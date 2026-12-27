import { describe, expect, it } from "vitest";

import { formatRs } from "@/lib/format";
import { normalizePkPhone } from "@/lib/phone";

describe("Pakistani mobile numbers", () => {
  it("accepts 03XXXXXXXXX and +923XXXXXXXXX and stores +92…", () => {
    expect(normalizePkPhone("03001234567")).toBe("+923001234567");
    expect(normalizePkPhone("+923001234567")).toBe("+923001234567");
    expect(normalizePkPhone("0300-123 4567")).toBe("+923001234567");
  });
  it("refuses landlines, short and foreign numbers", () => {
    expect(normalizePkPhone("0421234567")).toBeNull();
    expect(normalizePkPhone("0300123456")).toBeNull();
    expect(normalizePkPhone("+14155550100")).toBeNull();
  });
});

describe("prices", () => {
  it("formats rupees as Rs. 1,699", () => {
    expect(formatRs(1699)).toBe("Rs. 1,699");
  });
});
