import { describe, expect, test } from "vitest";
import { HANDOVER_ITEMS, isHandoverId, toggleHandover } from "./handover";
import { describeSearch, matchesSearch } from "./saved-search-match";

const listing = { title: "Ghost Invoice", stack: "TypeScript, Next.js", category: "saas-web", verdict: "sell" };

describe("saved-search matching (v0.7.0)", () => {
  test.each([
    [{ q: "", category: null, verdict: null }, true],
    [{ q: "next.js", category: null, verdict: null }, true],
    [{ q: "invoice", category: "saas-web", verdict: "sell" }, true],
    [{ q: "django", category: null, verdict: null }, false],
    [{ q: "", category: "game", verdict: null }, false],
    [{ q: "", category: null, verdict: "archive" }, false],
  ])("%j -> %s", (s, expected) => expect(matchesSearch(s, listing)).toBe(expected));

  test("labels", () => {
    expect(describeSearch({ q: "", category: null, verdict: null }, (x) => x)).toBe("All new listings");
    expect(describeSearch({ q: "next", category: "saas-web", verdict: "sell" }, () => "SaaS")).toBe("“next” · SaaS · Sell verdict");
  });
});

describe("handover checklist (v0.7.0)", () => {
  test("toggles in list order and ignores unknown ids", () => {
    let done = toggleHandover([], "secrets");
    done = toggleHandover(done, "repo");
    expect(done).toEqual(["repo", "secrets"]);
    expect(toggleHandover([...done, "bogus"], "repo")).toEqual(["secrets"]);
    expect(isHandoverId("bogus")).toBe(false);
    expect(HANDOVER_ITEMS.length).toBe(8);
  });
});
