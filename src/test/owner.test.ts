import { describe, expect, it } from "vitest";

import { isOwnerEmail } from "@/lib/owner";

describe("only OWNER_EMAIL is admin", () => {
  it("accepts the owner's confirmed email, whatever its letter case", () => {
    expect(isOwnerEmail("Owner@Shop.pk", true, "owner@shop.pk ")).toBe(true);
  });
  it("refuses other emails, unconfirmed emails and a missing OWNER_EMAIL", () => {
    expect(isOwnerEmail("someone@else.pk", true, "owner@shop.pk")).toBe(false);
    expect(isOwnerEmail("owner@shop.pk", false, "owner@shop.pk")).toBe(false);
    expect(isOwnerEmail("owner@shop.pk", true, undefined)).toBe(false);
    expect(isOwnerEmail("", true, "")).toBe(false);
  });
});
