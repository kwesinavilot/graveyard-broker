import { describe, expect, test } from "vitest";
import { STAT_THRESHOLDS, visibleStats } from "./platform-stats";

describe("landing stats only show real, meaningful numbers", () => {
  test("nothing on a new site", () => {
    expect(visibleStats({ repos: 3, secrets: 1, listings: 0 })).toEqual([]);
  });
  test("each stat appears once it passes its threshold", () => {
    const s = visibleStats({ repos: 1240, secrets: STAT_THRESHOLDS.secrets, listings: 2 });
    expect(s.map((x) => x.label)).toEqual(["repos scanned", "leaked secrets caught before a sale"]);
    expect(s[0].value).toBe("1,240");
  });
});
