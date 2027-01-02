import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";

import { Wordmark } from "@/components/admin/Wordmark";
import { formatRs } from "@/lib/format";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Aurevo: streetwear made in Pakistan" },
      { name: "description", content: "Shop Aurevo streetwear online. Cash on Delivery across Pakistan." },
    ],
  }),
  component: Store,
});

type Product = { id: string; name: string; description: string; price: number; soldOut: boolean; images: string[]; sizes: { size: string; stock: number }[] };
type Line = { product: Product; size: string; quantity: number };

const field = "w-full border border-border bg-background p-3 text-base";
const button = "w-full bg-foreground p-3 text-background disabled:opacity-50";

function Store() {
  const [products, setProducts] = useState<Product[] | null>(null);
  const [delivery, setDelivery] = useState(0);
  const [bag, setBag] = useState<Line[]>([]);
  const [picked, setPicked] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [whatsapp, setWhatsapp] = useState("");

  useEffect(() => {
    fetch("/api/public/storefront")
      .then((r) => (r.ok ? r.json() : Promise.reject(r)))
      .then((data) => {
        setProducts(data.products);
        setDelivery(data.settings.deliveryCharge);
      })
      .catch(() => setMessage("The store couldn’t load. Please refresh the page."));
  }, []);

  const add = (product: Product, size: string) =>
    setBag((lines) => {
      const found = lines.find((l) => l.product.id === product.id && l.size === size);
      if (!found) return [...lines, { product, size, quantity: 1 }];
      const stock = product.sizes.find((s) => s.size === size)?.stock ?? 0;
      return lines.map((l) => (l === found ? { ...l, quantity: Math.min(l.quantity + 1, stock, 10) } : l));
    });

  const order = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const customer = Object.fromEntries(new FormData(form)) as Record<string, string>;
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch("/api/public/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...customer, items: bag.map((l) => ({ productId: l.product.id, size: l.size, quantity: l.quantity })) }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error?.message ?? data.message ?? data.error ?? "Please check your details and try again.");
      const text = [
        `New Aurevo order ${data.orderNumber}`,
        `Name: ${customer["name"]}`,
        `Phone: ${customer["phone"]}`,
        `Address: ${customer["address"]}, ${customer["city"]}`,
        ...data.items.map((i: { productName: string; size: string; quantity: number }) => `${i.productName} | Size ${i.size} | Qty ${i.quantity}`),
        `Total (Cash on Delivery): ${formatRs(data.total)}`,
      ].join("\n");
      setWhatsapp(`https://wa.me/923218645838?text=${encodeURIComponent(text)}`);
      setMessage(`Order ${data.orderNumber} placed. Total ${formatRs(data.total)}.`);
      setBag([]);
      form.reset();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "The order was not placed.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="mx-auto max-w-5xl space-y-10 px-4 py-8">
      <Wordmark className="text-5xl" />
      {products === null && !message && <p>Loading…</p>}
      {products?.length === 0 && <p>New pieces are coming soon.</p>}
      <div className="grid grid-cols-2 gap-4 md:grid-cols-3">
        {products?.map((p) => {
          const available = p.sizes.filter((s) => s.stock > 0);
          const size = picked[p.id] ?? available[0]?.size;
          const out = p.soldOut || !size;
          return (
            <article key={p.id} className="space-y-2">
              {p.images[0] && <img src={p.images[0]} alt={p.name} className="aspect-[3/4] w-full object-cover" />}
              <h2 className="font-display font-extrabold">{p.name}</h2>
              <p>{formatRs(p.price)}</p>
              <p className="text-sm text-muted-foreground">{p.description}</p>
              {!out && (
                <select aria-label={`Size for ${p.name}`} className={field} value={size} onChange={(e) => setPicked({ ...picked, [p.id]: e.target.value })}>
                  {available.map((s) => (
                    <option key={s.size}>{s.size}</option>
                  ))}
                </select>
              )}
              <button type="button" className={button} disabled={out} onClick={() => size && add(p, size)}>
                {out ? "Sold out" : "Add to bag"}
              </button>
            </article>
          );
        })}
      </div>

      <section className="max-w-md space-y-3 border-t border-border pt-6">
        <h2 className="font-display text-2xl font-extrabold">Your bag</h2>
        {bag.length === 0 && <p>Your bag is empty.</p>}
        {bag.map((l, index) => (
          <p key={`${l.product.id}${l.size}`} className="flex justify-between gap-2">
            <span>
              {l.product.name}, {l.size} × {l.quantity}
            </span>
            <button type="button" className="underline" onClick={() => setBag(bag.filter((_, i) => i !== index))}>
              Remove
            </button>
          </p>
        ))}
        {bag.length > 0 && <p className="text-sm">Delivery is up to {formatRs(delivery)}. Your final total shows after ordering.</p>}
        <form onSubmit={order} className="space-y-3">
          <input name="name" placeholder="Name" required className={field} />
          <input name="phone" type="tel" placeholder="Mobile number, like 03001234567" required className={field} />
          <input name="address" placeholder="Address" required className={field} />
          <input name="city" placeholder="City" required className={field} />
          <button className={button} disabled={busy || bag.length === 0}>
            {busy ? "Placing order…" : "Place order (Cash on Delivery)"}
          </button>
        </form>
        <p role="status">{message}</p>
        {whatsapp && (
          <a href={whatsapp} target="_blank" rel="noreferrer" className={`${button} block text-center`}>
            Send order on WhatsApp
          </a>
        )}
      </section>

      <Link to="/admin" className="inline-block text-sm underline">
        Owner sign in
      </Link>
    </main>
  );
}
