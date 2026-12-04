import { describe, expect, test } from "vitest";
import { allVersions } from "@/lib/agreements";
import { stripQuery } from "./analytics";

describe("analytics (v0.8.0)", () => {
  test("query strings and hashes are removed before sending", () => {
    expect(stripQuery({ type: "pageview", url: "https://gb.app/reset-password?token=SECRET#x" })?.url).toBe("https://gb.app/reset-password");
    expect(stripQuery({ type: "pageview", url: "https://gb.app/unsubscribe?u=1&t=SECRET" })?.url).toBe("https://gb.app/unsubscribe");
    expect(stripQuery({ type: "pageview", url: "https://gb.app/marketplace" })?.url).toBe("https://gb.app/marketplace");
    expect(stripQuery({ type: "pageview", url: "not a url" })).toBeNull();
  });
  test("the privacy policy got a new version that mentions analytics; the old one is kept", () => {
    const v = allVersions("privacy-policy");
    expect(v).toHaveLength(2);
    expect(v[0].body).not.toContain("Web Analytics");
    expect(v[1].body).toContain("Vercel Web Analytics");
    expect(v[1].version).not.toBe(v[0].version);
  });
});
