import { describe, expect, test } from "vitest";
import { summarise } from "./earnings";

describe("earnings summary (v0.14.0)", () => {
  test("totals accepted and sold deals separately", () => {
    const d = (amount: number, sold: boolean) => ({ listingId: "l", title: "t", buyerName: "b", amount, acceptedAt: null, sold });
    expect(summarise([d(700, true), d(300, false), d(1200, true)])).toEqual({ acceptedCount: 3, acceptedTotal: 2200, soldCount: 2, soldTotal: 1900 });
    expect(summarise([])).toEqual({ acceptedCount: 0, acceptedTotal: 0, soldCount: 0, soldTotal: 0 });
  });
});
