import { describe, expect, test } from "vitest";
import { parseMarketQuery } from "./marketplace";

describe("marketplace query parsing", () => {
  test("defaults", () => {
    expect(parseMarketQuery({}, false)).toEqual({ q: "", category: null, sort: "newest", page: 1 });
    expect(parseMarketQuery({ category: "game" }, false).category).toBe("game");
    expect(parseMarketQuery({ category: "medical-records" }, false).category).toBeNull();
  });

  test("price sorting is members-only", () => {
    expect(parseMarketQuery({ sort: "price-low" }, false).sort).toBe("newest");
    expect(parseMarketQuery({ sort: "price-low" }, true).sort).toBe("price-low");
  });

  test("rejects unknown sorts, clamps pages, trims search; verdict is no longer a filter", () => {
    const r = parseMarketQuery({ sort: "random", page: "-4", q: `  ${"x".repeat(200)}  ` }, true);
    expect(r.sort).toBe("newest");
    expect(r.page).toBe(1);
    expect(r.q).toHaveLength(80);
    expect(parseMarketQuery({ page: "99999" }, true).page).toBe(1000);
    expect("verdict" in parseMarketQuery({ verdict: "sell" } as never, false)).toBe(false);
  });
});
