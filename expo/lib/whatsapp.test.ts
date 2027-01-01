import { expect, test } from "bun:test";

import { orderMessage, whatsappUrl } from "./whatsapp";

const order = {
  orderNumber: "AUR-1042",
  status: "new",
  createdAt: "2027-01-01T10:00:00.000Z",
  subtotal: 3398,
  discount: 0,
  delivery: 250,
  total: 3648,
  items: [{ productName: "Box Tee", size: "M", quantity: 2, unitPrice: 1699, lineTotal: 3398 }],
};
const customer = { name: "Ali Khan", phone: "+923001234567", address: "House 1, Street 2", city: "Lahore" };

test("the WhatsApp button opens the store's number with the order details filled in", () => {
  const url = whatsappUrl(order, customer);
  expect(url.startsWith("https://wa.me/923218645838?text=")).toBe(true);
  const text = decodeURIComponent(url.split("?text=")[1] ?? "");
  expect(text).toBe(orderMessage(order, customer));
  expect(text).toContain("AUR-1042");
  expect(text).toContain("Ali Khan");
  expect(text).toContain("House 1, Street 2, Lahore");
  expect(text).toContain("• Box Tee | Size M | Qty 2 | Rs. 3,398");
  expect(text).toContain("Total (Cash on Delivery): Rs. 3,648");
});
