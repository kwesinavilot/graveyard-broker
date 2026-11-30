import { describe, expect, test } from "vitest";
import { parseRepoUrl } from "./url";

// FR-01 / NFR-04
describe("parseRepoUrl", () => {
  test.each([
    ["https://github.com/expressjs/morgan", "expressjs/morgan"],
    ["https://github.com/expressjs/morgan/", "expressjs/morgan"],
    ["https://github.com/expressjs/morgan.git", "expressjs/morgan"],
    ["https://www.github.com/Owner-1/repo.name_x", "owner-1/repo.name_x"],
    ["  https://github.com/a/b  ", "a/b"],
  ])("accepts %s", (input, fullName) => {
    expect(parseRepoUrl(input)?.fullName).toBe(fullName);
  });

  test.each([
    "http://github.com/a/b",
    "https://gitlab.com/a/b",
    "https://github.com.evil.com/a/b",
    "https://evil.com/github.com/a/b",
    "https://github.com/a",
    "https://github.com/a/b/tree/main",
    "https://github.com/a/b?x=1",
    "https://github.com/a/b#readme",
    "https://user:pass@github.com/a/b",
    "https://github.com:8443/a/b",
    "https://github.com/-bad/b",
    "https://github.com/a/..",
    "https://github.com/a/b/../../c",
    "github.com/a/b",
    "javascript:alert(1)",
    "",
  ])("rejects %s", (input) => {
    expect(parseRepoUrl(input)).toBeNull();
  });

  test("canonical URL is rebuilt from validated parts", () => {
    expect(parseRepoUrl("https://www.github.com/a/b.git/")?.url).toBe("https://github.com/a/b");
  });
});
