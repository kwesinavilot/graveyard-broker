import { describe, expect, test } from "vitest";
import { planReads } from "./files";

describe("read planning for large repos (FR-02)", () => {
  const tree = [
    ...Array.from({ length: 50 }, (_, i) => ({ path: `src/deep/a/b/file${i}.ts`, size: 1000 })),
    { path: "packages/api/package.json", size: 800 },
    { path: "LICENSE", size: 1000 },
    { path: "README.md", size: 3000 },
    { path: ".env.production", size: 200 },
    { path: ".github/workflows/ci.yml", size: 500 },
    { path: "assets/logo.png", size: 5000 },
    { path: "node_modules/x/index.js", size: 100 },
    { path: "huge.sql", size: 10_000_000 },
  ];

  test("reads the most useful files first within the budget", () => {
    const plan = planReads(tree, 5, 1_000_000);
    expect(plan.paths.slice(0, 2).sort()).toEqual(["LICENSE", "README.md"]);
    expect(plan.paths).toContain(".env.production");
    expect(plan.paths).toContain("packages/api/package.json");
    expect(plan.paths).toContain(".github/workflows/ci.yml");
    expect(plan.paths).toHaveLength(5);
    expect(plan.overBudget).toBe(true);
  });

  test("counts only eligible files and skips binaries, vendored and oversized files", () => {
    const plan = planReads(tree);
    expect(plan.eligibleFiles).toBe(55);
    expect(plan.paths).not.toContain("assets/logo.png");
    expect(plan.paths).not.toContain("node_modules/x/index.js");
    expect(plan.paths).not.toContain("huge.sql");
    expect(plan.overBudget).toBe(false);
  });

  test("the byte budget skips big files but still fits smaller ones after them", () => {
    const plan = planReads([{ path: "a.ts", size: 900 }, { path: "b.ts", size: 50 }], 10, 100);
    expect(plan.paths).toEqual(["b.ts"]);
    expect(plan.overBudget).toBe(true);
  });
});
