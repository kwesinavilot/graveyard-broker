// Report contract from spec section 7. The scanner is deterministic code and
// produces these types; the AI model only explains them.

export type Severity = "blocker" | "high" | "medium" | "low";

export type FindingCategory =
  | "secrets"
  | "license"
  | "dependencies"
  | "docs"
  | "tests"
  | "activity"
  | "structure";

export type Effort = "small" | "medium" | "large";

export interface Evidence {
  path: string | null;
  line: number | null;
  rule: string;
}

/** Never carries a secret value. Secrets are redacted at detection time. */
export interface Finding {
  id: string;
  category: FindingCategory;
  severity: Severity;
  title: string;
  evidence: Evidence;
  fix: string;
  effort: Effort;
}

export interface ScanCoverage {
  filesInTree: number;
  filesRead: number;
  sampled: boolean;
  /** What the scan did and did not check, shown on every report. */
  checked: string[];
  notChecked: string[];
}

export interface ScanReport {
  repo: { owner: string; name: string; commitSha: string; defaultBranch: string };
  stack: string[];
  coverage: ScanCoverage;
  findings: Finding[];
}

export type Verdict = "revive" | "sell" | "archive";
export type Confidence = "high" | "medium" | "low";
