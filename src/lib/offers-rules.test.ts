import { describe, expect, test } from "vitest";
import { cleanCategories, isCategoryId } from "./categories";
import { effectiveStatus, offerSchema, offerSummary } from "./offers";
import { safeNext } from "./safe-next";

describe("offers (v0.5.0)", () => {
  test("validation", () => {
    expect(offerSchema.safeParse({ amount: "800", terms: "", days: "7" }).success).toBe(true);
    expect(offerSchema.safeParse({ amount: "0", days: "7" }).success).toBe(false);
    expect(offerSchema.safeParse({ amount: "12.5", days: "7" }).success).toBe(false);
    expect(offerSchema.safeParse({ amount: "2000000", days: "7" }).success).toBe(false);
    expect(offerSchema.safeParse({ amount: "800", days: "9" }).success).toBe(false);
  });
  test("pending offers past their expiry read as expired", () => {
    const past = new Date(Date.now() - 1000), future = new Date(Date.now() + 1e6);
    expect(effectiveStatus({ status: "pending", expiresAt: past })).toBe("expired");
    expect(effectiveStatus({ status: "pending", expiresAt: future })).toBe("pending");
    expect(effectiveStatus({ status: "accepted", expiresAt: past })).toBe("accepted");
  });
  test("summary", () => {
    expect(offerSummary({ amount: 1500, terms: "Includes domain", expiresAt: new Date("2026-12-11T12:00:00Z") })).toBe(
      "Offered $1,500. Open until 11 Dec 2026. Terms: Includes domain",
    );
  });
});

describe("categories and redirects", () => {
  test("categories", () => {
    expect(isCategoryId("game")).toBe(true);
    expect(isCategoryId("medical-records")).toBe(false);
    expect(cleanCategories(["mobile", "x", "saas-web", "mobile"])).toEqual(["saas-web", "mobile"]);
  });
  test("safeNext blocks open redirects", () => {
    for (const bad of ["https://evil.com", "//evil.com", "/\\evil.com", "", 42]) expect(safeNext(bad)).toBe("/");
    expect(safeNext("/l/abc?x=1")).toBe("/l/abc?x=1");
  });
});
