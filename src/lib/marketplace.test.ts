import { describe, expect, test } from "vitest";
import { parseMarketQuery } from "./marketplace";

describe("marketplace query parsing", () => {
  test("defaults", () => {
    expect(parseMarketQuery({}, false)).toEqual({ q: "", verdict: null, category: null, sort: "newest", page: 1 });
    expect(parseMarketQuery({ category: "game" }, false).category).toBe("game");
    expect(parseMarketQuery({ category: "medical-records" }, false).category).toBeNull();
  });

  test("price sorting is members-only", () => {
    expect(parseMarketQuery({ sort: "price-low" }, false).sort).toBe("newest");
    expect(parseMarketQuery({ sort: "price-low" }, true).sort).toBe("price-low");
  });

  test("rejects unknown verdicts and sorts, clamps pages, trims search", () => {
    const r = parseMarketQuery({ verdict: "steal", sort: "random", page: "-4", q: `  ${"x".repeat(200)}  ` }, true);
    expect(r.verdict).toBeNull();
    expect(r.sort).toBe("newest");
    expect(r.page).toBe(1);
    expect(r.q).toHaveLength(80);
    expect(parseMarketQuery({ page: "99999" }, true).page).toBe(1000);
    expect(parseMarketQuery({ verdict: "sell" }, false).verdict).toBe("sell");
  });
});
