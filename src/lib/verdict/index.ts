// Verdict engine (spec section 8). A pure function of the report: no network,
// no model. The model may rephrase the reason later but never changes these.

import { stackBand } from "@/lib/scanner/stack";
import type { Confidence, Finding, FindingCategory, ScanReport, Severity, Verdict } from "@/lib/scanner/types";

export const WEIGHTS = {
  security: 30,
  license: 20,
  dependencies: 20,
  docs: 15,
  tests: 10,
  activity: 5,
} as const;

type Bucket = keyof typeof WEIGHTS;

const BUCKET_OF: Record<FindingCategory, Bucket> = {
  secrets: "security",
  license: "license",
  dependencies: "dependencies",
  docs: "docs",
  tests: "tests",
  activity: "activity",
  structure: "docs",
};

// Share of a bucket's weight one finding of this severity removes.
const SEVERITY_SHARE: Record<Severity, number> = { blocker: 1, high: 0.5, medium: 0.25, low: 0.08 };
export const BLOCKER_CAP = 59;
const MEDIUM_CEILING = 0.6;
const LOW_CEILING = 0.25;

export interface ScoreBreakdown {
  total: number;
  /** Score if every finding were fixed except large-effort ones. */
  afterFixes: number;
  capped: boolean;
  buckets: Record<Bucket, { score: number; max: number }>;
}

function bucketScores(findings: Finding[], report: ScanReport): Record<Bucket, number> {
  // Many small issues should not add up to one serious one, so low and medium
  // findings have a ceiling per bucket. Blockers and highs are uncapped.
  const byBucket = {} as Record<Bucket, Record<Severity, number>>;
  for (const b of Object.keys(WEIGHTS) as Bucket[]) byBucket[b] = { blocker: 0, high: 0, medium: 0, low: 0 };
  for (const f of findings) byBucket[BUCKET_OF[f.category]][f.severity] += SEVERITY_SHARE[f.severity];
  const loss = {} as Record<Bucket, number>;
  for (const b of Object.keys(WEIGHTS) as Bucket[]) {
    const s = byBucket[b];
    loss[b] = s.blocker + s.high + Math.min(s.medium, MEDIUM_CEILING) + Math.min(s.low, LOW_CEILING);
  }

  const out = {} as Record<Bucket, number>;
  for (const b of Object.keys(WEIGHTS) as Bucket[]) {
    out[b] = Math.max(0, WEIGHTS[b] * (1 - Math.min(1, loss[b])));
  }
  // Activity is also earned, not only lost: traction and recent work.
  const h = report.hygiene;
  const traction = h.stars + h.forks * 2;
  const earned = (traction >= 50 ? 2.5 : traction >= 10 ? 1.5 : traction > 0 ? 0.5 : 0) + (h.daysSinceLastPush < 365 ? 2.5 : h.daysSinceLastPush < 1095 ? 1 : 0);
  out.activity = Math.min(WEIGHTS.activity, out.activity * 0.4 + earned);
  return out;
}

export function score(report: ScanReport): ScoreBreakdown {
  const raw = bucketScores(report.findings, report);
  const sum = Object.values(raw).reduce((a, b) => a + b, 0);
  const hasBlocker = report.findings.some((f) => f.severity === "blocker");
  const total = Math.round(hasBlocker ? Math.min(sum, BLOCKER_CAP) : sum);

  const remaining = report.findings.filter((f) => f.effort === "large");
  const after = bucketScores(remaining, report);
  const afterSum = Object.values(after).reduce((a, b) => a + b, 0);
  const afterBlocker = remaining.some((f) => f.severity === "blocker");
  const afterFixes = Math.round(afterBlocker ? Math.min(afterSum, BLOCKER_CAP) : afterSum);

  const buckets = {} as ScoreBreakdown["buckets"];
  for (const b of Object.keys(WEIGHTS) as Bucket[]) buckets[b] = { score: Math.round(raw[b] * 10) / 10, max: WEIGHTS[b] };
  return { total, afterFixes, capped: hasBlocker && sum > BLOCKER_CAP, buckets };
}

// ---------------------------------------------------------------------------
// Fix list (FR-10): ordered by effect on sale readiness, then by effort.
// ---------------------------------------------------------------------------

const EFFORT_RANK = { small: 0, medium: 1, large: 2 } as const;

export function impactOf(f: Finding): number {
  const base = WEIGHTS[BUCKET_OF[f.category]] * SEVERITY_SHARE[f.severity];
  return f.severity === "blocker" ? base + 100 : base;
}

export function fixList(findings: Finding[]): Finding[] {
  return [...findings].sort(
    (a, b) => impactOf(b) - impactOf(a) || EFFORT_RANK[a.effort] - EFFORT_RANK[b.effort] || a.id.localeCompare(b.id),
  );
}

// ---------------------------------------------------------------------------
// Verdict (FR-08)
// ---------------------------------------------------------------------------

export interface VerdictResult {
  verdict: Verdict;
  reason: string;
  /** Fixes the owner should make before listing (blockers and highs). */
  fixesBeforeSale: number;
  confidence: Confidence;
  confidenceReason: string;
  score: ScoreBreakdown;
  band: "high" | "medium" | "low";
  runs: boolean;
}

export function decide(report: ScanReport): VerdictResult {
  const s = score(report);
  const h = report.hygiene;
  const blockers = report.findings.filter((f) => f.severity === "blocker");
  const highs = report.findings.filter((f) => f.severity === "high");
  const costlyBlockers = blockers.filter((f) => f.effort === "large").length;
  const band = stackBand(report.stack);
  const runs = h.readme.hasSetup && h.tests.present;
  const traction = h.stars + h.forks * 2;
  const recent = h.daysSinceLastPush < 180 || h.recentCommits >= 5;
  const fixesBeforeSale = blockers.length + highs.length;

  let verdict: Verdict;
  let reason: string;
  if ((recent || traction >= 200) && blockers.length === 0 && band !== "low" && s.total >= 60) {
    verdict = "revive";
    reason = "This still has life. Updating it costs less than selling it.";
  } else if (costlyBlockers > 0 || s.afterFixes < 40 || (traction < 3 && !runs && s.afterFixes < 55)) {
    verdict = "archive";
    reason = "Keep it as a portfolio piece. Selling is unlikely to pay.";
  } else {
    verdict = "sell";
    reason =
      fixesBeforeSale === 0
        ? "Worth listing as it is."
        : `Worth listing after ${fixesBeforeSale} ${fixesBeforeSale === 1 ? "fix" : "fixes"}.`;
  }

  const c = report.coverage;
  const readRatio = c.eligibleFiles ? c.filesRead / c.eligibleFiles : 1;
  const depsUnchecked = c.notChecked.some((n) => n.startsWith("Known vulnerabilities") || n.startsWith("Latest dependency"));
  let confidence: Confidence;
  let confidenceReason: string;
  if (readRatio < 0.3) {
    confidence = "low";
    confidenceReason = `Only ${Math.round(readRatio * 100)}% of the text files were read.`;
  } else if (c.sampled || depsUnchecked) {
    confidence = "medium";
    confidenceReason = c.sampled
      ? `The repo was sampled: ${c.filesRead} of ${c.eligibleFiles} text files were read.`
      : "Some dependency checks could not run.";
  } else {
    confidence = "high";
    confidenceReason = "Every text file under the size cap was read and every check ran.";
  }

  return { verdict, reason, fixesBeforeSale, confidence, confidenceReason, score: s, band, runs };
}

// ---------------------------------------------------------------------------
// Value range (FR-09). Seeded from public small-project marketplace ranges
// (a few hundred to a few thousand dollars). Never a single number.
// ---------------------------------------------------------------------------

export interface ValueRange {
  low: number;
  high: number;
  factors: { label: string; effect: string }[];
  assumptions: string[];
}

const SCORE_BANDS: { min: number; low: number; high: number; label: string }[] = [
  { min: 80, low: 600, high: 3000, label: "readiness score 80 or above" },
  { min: 60, low: 300, high: 1500, label: "readiness score 60 to 79" },
  { min: 40, low: 150, high: 800, label: "readiness score 40 to 59" },
  { min: 0, low: 50, high: 300, label: "readiness score below 40" },
];

export const RANGE_CAP = 6000;

function round50(n: number): number {
  return Math.max(50, Math.round(n / 50) * 50);
}

export function valueRange(report: ScanReport, v: VerdictResult): ValueRange {
  const sb = SCORE_BANDS.find((b) => v.score.total >= b.min)!;
  const h = report.hygiene;
  const traction = h.stars + h.forks * 2;
  const tractionMult = traction >= 1000 ? 2.5 : traction >= 200 ? 1.8 : traction >= 50 ? 1.3 : traction >= 10 ? 1.1 : 1;
  const stackMult = v.band === "high" ? 1.2 : v.band === "medium" ? 1 : 0.8;
  const runsMult = v.runs ? 1.15 : 0.85;
  const mult = tractionMult * stackMult * runsMult;

  const moves = [
    { label: `Traction: ${h.stars} stars, ${h.forks} forks`, m: tractionMult },
    { label: `Stack popularity: ${v.band}`, m: stackMult },
    { label: v.runs ? "Setup instructions and tests present" : "Missing setup instructions or tests", m: runsMult },
  ];
  const factors = [
    { label: `Base range for a ${sb.label}`, effect: `$${sb.low} to $${sb.high}` },
    ...moves
      .filter((x) => x.m !== 1)
      .sort((a, b) => Math.abs(Math.log(b.m)) - Math.abs(Math.log(a.m)))
      .map((x) => ({ label: x.label, effect: `${x.m > 1 ? "+" : "−"}${Math.round(Math.abs(x.m - 1) * 100)}%` })),
  ].slice(0, 3);

  // Small-project marketplaces rarely list above a few thousand dollars, so the
  // range is capped rather than extrapolated from big open-source traction.
  const high = Math.min(RANGE_CAP, Math.max(round50(sb.low * mult) + 100, round50(sb.high * mult)));
  const low = Math.min(round50(sb.low * mult), high - 100);
  return {
    low,
    high,
    factors,
    assumptions: [
      "An estimate, not an appraisal.",
      "Based on public asking prices for small projects on developer marketplaces, not on completed sales.",
      "Counts the code and repo only. Revenue, users and domain names are not included.",
      `Capped at $${RANGE_CAP.toLocaleString("en-US")}, around the top of typical small-project asking prices. Well-known open-source projects are usually not sold this way.`,
    ],
  };
}
