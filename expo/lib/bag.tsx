import AsyncStorage from "@react-native-async-storage/async-storage";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

import type { CreateOrderOutput } from "./api.gen";
import { bagTotals, type BagTotals } from "./pricing";
import { useStore, type Product } from "./store";
import type { OrderCustomer } from "./whatsapp";

const BAG_KEY = "aurevo.bag.v1";
const ORDER_KEY = "aurevo.lastOrder.v1";
export const MAX_PER_LINE = 10;

export interface BagLine {
  productId: string;
  size: string;
  quantity: number;
  // Kept so the bag still reads when the shop has not loaded yet.
  name: string;
  price: number;
  image: string | null;
}

export interface ResolvedLine extends BagLine {
  key: string;
  /** False when the piece or size left the shop since it was added. */
  available: boolean;
  /** How many of this size can still be ordered. */
  max: number;
}

export interface LastOrder {
  order: CreateOrderOutput;
  phone: string;
  /** Who the order is for; orders placed before this was kept have none. */
  customer?: OrderCustomer;
}

interface BagValue {
  ready: boolean;
  lines: ResolvedLine[];
  count: number;
  totals: BagTotals;
  add: (product: Product, size: string) => void;
  setQuantity: (productId: string, size: string, quantity: number) => void;
  restore: (line: BagLine) => void;
  clear: () => void;
  lastOrder: LastOrder | null;
  setLastOrder: (order: LastOrder) => void;
}

const BagContext = createContext<BagValue | null>(null);
const same = (line: BagLine, productId: string, size: string) => line.productId === productId && line.size === size;

export function BagProvider({ children }: { children: ReactNode }) {
  const { data } = useStore();
  const [bag, setBag] = useState<BagLine[]>([]);
  const [ready, setReady] = useState(false);
  const [lastOrder, setLast] = useState<LastOrder | null>(null);

  useEffect(() => {
    void AsyncStorage.multiGet([BAG_KEY, ORDER_KEY])
      .then((pairs) => {
        const saved = pairs[0]?.[1];
        const order = pairs[1]?.[1];
        if (saved) setBag(JSON.parse(saved) as BagLine[]);
        if (order) setLast(JSON.parse(order) as LastOrder);
      })
      .catch(() => {})
      .finally(() => setReady(true));
  }, []);

  useEffect(() => {
    if (ready) void AsyncStorage.setItem(BAG_KEY, JSON.stringify(bag)).catch(() => {});
  }, [bag, ready]);

  const add = useCallback((product: Product, size: string) => {
    const stock = product.sizes.find((s) => s.size === size)?.stock ?? 0;
    const limit = Math.min(MAX_PER_LINE, stock);
    setBag((current) => {
      const existing = current.find((line) => same(line, product.id, size));
      if (existing) {
        return current.map((line) => (line === existing ? { ...line, quantity: Math.min(limit, line.quantity + 1) } : line));
      }
      return [
        ...current,
        { productId: product.id, size, quantity: 1, name: product.name, price: product.price, image: product.images[0] ?? null },
      ];
    });
  }, []);

  const setQuantity = useCallback((productId: string, size: string, quantity: number) => {
    setBag((current) =>
      quantity <= 0
        ? current.filter((line) => !same(line, productId, size))
        : current.map((line) => (same(line, productId, size) ? { ...line, quantity: Math.min(MAX_PER_LINE, quantity) } : line)),
    );
  }, []);

  const restore = useCallback((line: BagLine) => {
    setBag((current) => (current.some((l) => same(l, line.productId, line.size)) ? current : [...current, line]));
  }, []);

  const clear = useCallback(() => setBag([]), []);

  const setLastOrder = useCallback((order: LastOrder) => {
    setLast(order);
    void AsyncStorage.setItem(ORDER_KEY, JSON.stringify(order)).catch(() => {});
  }, []);

  const value = useMemo<BagValue>(() => {
    const lines: ResolvedLine[] = bag.map((line) => {
      const product = data?.products.find((p) => p.id === line.productId);
      const stock = product?.sizes.find((s) => s.size === line.size)?.stock ?? 0;
      // Until the shop has loaded, trust what was saved.
      const available = data ? Boolean(product) && !product?.soldOut && stock > 0 : true;
      return {
        ...line,
        key: `${line.productId}:${line.size}`,
        name: product?.name ?? line.name,
        price: product?.price ?? line.price,
        image: product?.images[0] ?? line.image,
        available,
        max: data ? Math.min(MAX_PER_LINE, stock) : MAX_PER_LINE,
      };
    });
    const buyable = lines.filter((line) => line.available);
    return {
      ready,
      lines,
      count: buyable.reduce((sum, line) => sum + line.quantity, 0),
      totals: bagTotals(buyable, {
        deliveryCharge: data?.settings.deliveryCharge ?? 0,
        freeDeliveryThreshold: data?.settings.freeDeliveryThreshold ?? null,
      }),
      add,
      setQuantity,
      restore,
      clear,
      lastOrder,
      setLastOrder,
    };
  }, [bag, data, ready, add, setQuantity, restore, clear, lastOrder, setLastOrder]);

  return <BagContext.Provider value={value}>{children}</BagContext.Provider>;
}

export function useBag(): BagValue {
  const value = useContext(BagContext);
  if (!value) throw new Error("useBag needs BagProvider");
  return value;
}
