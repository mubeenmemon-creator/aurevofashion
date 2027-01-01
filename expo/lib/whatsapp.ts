import type { CreateOrderOutput } from "./api.gen";
import { formatRs } from "./pricing";

/** The store's WhatsApp number, digits only. */
export const STORE_WHATSAPP = "923218645838";

export interface OrderCustomer {
  name: string;
  phone: string;
  address: string;
  city: string;
}

/** The message the shopper sends the store after ordering. */
export function orderMessage(order: CreateOrderOutput, customer: OrderCustomer): string {
  return [
    `New Aurevo order ${order.orderNumber}`,
    `Name: ${customer.name}`,
    `Phone: ${customer.phone}`,
    `Address: ${customer.address}, ${customer.city}`,
    "Items:",
    ...order.items.map((i) => `• ${i.productName} | Size ${i.size} | Qty ${i.quantity} | ${formatRs(i.lineTotal)}`),
    `Subtotal: ${formatRs(order.subtotal)}`,
    ...(order.discount > 0 ? [`Discount: ${formatRs(order.discount)}`] : []),
    `Delivery: ${order.delivery === 0 ? "Free" : formatRs(order.delivery)}`,
    `Total (Cash on Delivery): ${formatRs(order.total)}`,
  ].join("\n");
}

export function whatsappUrl(order: CreateOrderOutput, customer: OrderCustomer): string {
  return `https://wa.me/${STORE_WHATSAPP}?text=${encodeURIComponent(orderMessage(order, customer))}`;
}
