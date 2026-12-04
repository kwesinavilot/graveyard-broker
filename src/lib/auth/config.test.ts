import { describe, expect, test } from "vitest";
import { computeTrustedOrigins } from "./config";

describe("trusted origins (Invalid origin fix)", () => {
  test("production: base URL, its www twin and Vercel URLs", () => {
    const o = computeTrustedOrigins({
      NODE_ENV: "production",
      BETTER_AUTH_URL: "https://graveyard-broker.vercel.app/",
      VERCEL_PROJECT_PRODUCTION_URL: "graveyard-broker.vercel.app",
      VERCEL_BRANCH_URL: "graveyard-broker-git-main-kwesi.vercel.app",
      VERCEL_URL: "graveyard-broker-abc123.vercel.app",
    });
    expect(o).toEqual(
      expect.arrayContaining([
        "https://graveyard-broker.vercel.app",
        "https://www.graveyard-broker.vercel.app",
        "https://graveyard-broker-git-main-kwesi.vercel.app",
        "https://graveyard-broker-abc123.vercel.app",
      ]),
    );
    expect(o.some((x) => x.includes("localhost"))).toBe(false);
  });
  test("custom domain with www trusts both", () => {
    expect(computeTrustedOrigins({ NODE_ENV: "production", BETTER_AUTH_URL: "https://www.example.com" })).toEqual(["https://www.example.com", "https://example.com"]);
  });
  test("development trusts localhost and 127.0.0.1 on the same port", () => {
    expect(computeTrustedOrigins({ NODE_ENV: "development", BETTER_AUTH_URL: "http://localhost:3000" }).sort()).toEqual(["http://127.0.0.1:3000", "http://localhost:3000"]);
  });
  test("ignores junk", () => {
    expect(computeTrustedOrigins({ BETTER_AUTH_URL: "not a url", VERCEL_URL: "" })).toEqual([]);
  });
});
