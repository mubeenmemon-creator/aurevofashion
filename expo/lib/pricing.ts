// Bag maths shown to the shopper. The backend works the same figures out again when the order is placed.
export const BUNDLE_MIN_PIECES = 3;
export const BUNDLE_RATE = 0.1;

/** "Rs. 1,699" */
export function formatRs(amount: number): string {
  return `Rs. ${Math.round(amount).toLocaleString("en-US")}`;
}

export interface BagTotals {
  pieces: number;
  subtotal: number;
  discount: number;
  delivery: number;
  total: number;
  /** Pieces still missing for the bundle saving; 0 once it applies. */
  piecesToBundle: number;
}

export function bagTotals(
  lines: { price: number; quantity: number }[],
  delivery: { deliveryCharge: number; freeDeliveryThreshold: number | null },
): BagTotals {
  const pieces = lines.reduce((sum, line) => sum + line.quantity, 0);
  const subtotal = lines.reduce((sum, line) => sum + line.price * line.quantity, 0);
  const discount = pieces >= BUNDLE_MIN_PIECES ? Math.round(subtotal * BUNDLE_RATE) : 0;
  const afterDiscount = subtotal - discount;
  const free = delivery.freeDeliveryThreshold !== null && afterDiscount >= delivery.freeDeliveryThreshold;
  const charge = pieces === 0 || free ? 0 : delivery.deliveryCharge;
  return {
    pieces,
    subtotal,
    discount,
    delivery: charge,
    total: afterDiscount + charge,
    piecesToBundle: Math.max(0, BUNDLE_MIN_PIECES - pieces),
  };
}
