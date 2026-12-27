import { describe, expect, test } from "bun:test";

import { bagTotals, formatRs } from "./pricing";
import { normalizePkPhone } from "./phone";

const delivery = { deliveryCharge: 250, freeDeliveryThreshold: null };

describe("bag totals", () => {
  test("3 or more pieces get the 10% bundle discount", () => {
    const totals = bagTotals([{ price: 1699, quantity: 2 }, { price: 2499, quantity: 1 }], delivery);
    expect(totals.subtotal).toBe(5897);
    expect(totals.discount).toBe(590);
    expect(totals.total).toBe(5897 - 590 + 250);
    expect(totals.piecesToBundle).toBe(0);
  });
  test("2 pieces get no discount and say 1 more is needed", () => {
    const totals = bagTotals([{ price: 1699, quantity: 2 }], delivery);
    expect(totals.discount).toBe(0);
    expect(totals.piecesToBundle).toBe(1);
    expect(totals.total).toBe(3398 + 250);
  });
  test("delivery is free from the owner's threshold", () => {
    expect(bagTotals([{ price: 3000, quantity: 1 }], { deliveryCharge: 250, freeDeliveryThreshold: 3000 }).delivery).toBe(0);
    expect(bagTotals([{ price: 2999, quantity: 1 }], { deliveryCharge: 250, freeDeliveryThreshold: 3000 }).delivery).toBe(250);
  });
});

test("prices read Rs. 1,699", () => {
  expect(formatRs(1699)).toBe("Rs. 1,699");
});

test("Pakistani mobile numbers become +92…", () => {
  expect(normalizePkPhone("0300 1234567")).toBe("+923001234567");
  expect(normalizePkPhone("+923001234567")).toBe("+923001234567");
  expect(normalizePkPhone("12345")).toBeNull();
});
