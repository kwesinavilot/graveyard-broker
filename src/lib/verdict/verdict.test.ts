import { describe, expect, test } from "vitest";
import { sampleIntel, sampleSnapshot, SAMPLE_NOW, sampleStoredScan } from "@/lib/sample";
import { buildReport } from "@/lib/scanner/assemble";
import { parseManifests } from "@/lib/scanner/deps";
import { BLOCKER_CAP, decide, fixList, RANGE_CAP, score, valueRange } from ".";

function report(edit?: (files: Record<string, string>) => void, meta?: Partial<ReturnType<typeof sampleSnapshot>["meta"]>) {
  const snap = sampleSnapshot();
  edit?.(snap.files);
  Object.assign(snap.meta, meta);
  return buildReport(snap, parseManifests(snap.files), sampleIntel(), SAMPLE_NOW);
}

describe("verdict engine (FR-08 to FR-10)", () => {
  test("north-star demo: sell after three fixes", () => {
    const { verdict } = sampleStoredScan();
    expect(verdict.verdict).toBe("sell");
    expect(verdict.fixesBeforeSale).toBe(3);
    expect(verdict.reason).toBe("Worth listing after 3 fixes.");
  });

  test("a blocker caps the score at 59", () => {
    const clean = report(
      (f) => {
        f["src/lib/aws.ts"] = "export const ses = 1;";
        f.LICENSE = "Permission is hereby granted, free of charge, to any person";
        f["README.md"] += "\n## Install\n\nnpm install\n" + "x".repeat(500);
        f["src/csv.test.ts"] = "test";
        f[".github/workflows/ci.yml"] = "on: push";
      },
      { stars: 900, forks: 100, pushedAt: "2026-11-01T00:00:00Z" },
    );
    clean.findings = clean.findings.filter((x) => x.category !== "dependencies");
    const s = score(clean);
    expect(s.total).toBeGreaterThan(BLOCKER_CAP);
    clean.findings.push({ id: "sec-x", category: "secrets", severity: "blocker", title: "x", evidence: { path: "a", line: 1, rule: "r" }, fix: "f", effort: "small" });
    expect(score(clean).total).toBeLessThanOrEqual(BLOCKER_CAP);
  });

  test("recent, popular and clean repos are revived", () => {
    const r = report(
      (f) => {
        delete f["src/lib/aws.ts"];
        f.LICENSE = "Permission is hereby granted, free of charge, to any person";
        f["README.md"] += "\n## Getting started\n\nnpm install && npm run dev\n";
        f["src/csv.test.ts"] = "test";
      },
      { stars: 400, pushedAt: "2026-10-20T00:00:00Z", recentCommits: 12 },
    );
    r.findings = r.findings.filter((x) => x.severity !== "high");
    expect(decide(r).verdict).toBe("revive");
  });

  test("no traction, no setup and a costly blocker means archive", () => {
    const r = report(undefined, { stars: 0, forks: 0 });
    r.findings.push({ id: "lic-x", category: "license", severity: "blocker", title: "x", evidence: { path: null, line: null, rule: "r" }, fix: "f", effort: "large" });
    expect(decide(r).verdict).toBe("archive");
  });

  test("fix list puts blockers first, then by impact, then by effort", () => {
    const fixes = fixList(sampleStoredScan().report.findings);
    expect(fixes[0].severity).toBe("blocker");
    const sev = fixes.map((f) => f.severity);
    expect(sev.indexOf("low")).toBeGreaterThan(sev.lastIndexOf("high"));
  });

  test("value range is always a range with factors and the estimate label (FR-09)", () => {
    const s = sampleStoredScan();
    expect(s.range.high).toBeGreaterThan(s.range.low);
    expect(s.range.factors.length).toBeGreaterThan(0);
    expect(s.range.assumptions[0]).toBe("An estimate, not an appraisal.");
  });

  test("value range is capped for famous repos", () => {
    const r = report(undefined, { stars: 50_000, forks: 9_000 });
    const v = decide(r);
    const range = valueRange(r, v);
    expect(range.high).toBeLessThanOrEqual(RANGE_CAP);
    expect(range.low).toBeLessThan(range.high);
  });

  test("confidence drops when the repo was sampled", () => {
    const snap = sampleSnapshot();
    snap.sampled = true;
    snap.eligibleFiles = 20;
    const r = buildReport(snap, parseManifests(snap.files), sampleIntel(), SAMPLE_NOW);
    expect(decide(r).confidence).toBe("medium");
    expect(r.coverage.notChecked.some((n) => n.includes("sampled"))).toBe(true);
  });
});
