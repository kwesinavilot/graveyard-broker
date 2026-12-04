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

// ---------------------------------------------------------------------------
// Input: what the fetch step hands to the pure passes.
// ---------------------------------------------------------------------------

export interface RepoMeta {
  owner: string;
  name: string;
  fullName: string;
  ownerId: string;
  description: string | null;
  homepage: string | null;
  defaultBranch: string;
  commitSha: string;
  pushedAt: string;
  createdAt: string;
  stars: number;
  forks: number;
  openIssues: number;
  archived: boolean;
  topics: string[];
  languages: Record<string, number>;
  /** Commits on the default branch in the last 90 days (capped at 100). */
  recentCommits: number;
}

export interface TreeEntry {
  path: string;
  size: number;
}

export interface RepoSnapshot {
  meta: RepoMeta;
  /** Every file in the repo, with sizes. */
  tree: TreeEntry[];
  /** Text contents of the files that were read, keyed by path. */
  files: Record<string, string>;
  /** Files that passed the filters (text, not vendored, under the size cap). */
  eligibleFiles: number;
  /** True when the read budget, the deadline or a truncated tree cut the scan short. */
  sampled: boolean;
  /** GitHub truncated the file list (over 100,000 entries). */
  treeTruncated?: boolean;
  strategy?: "tarball" | "raw";
}

// ---------------------------------------------------------------------------
// Dependencies
// ---------------------------------------------------------------------------

export type Ecosystem = "npm" | "PyPI" | "Go" | "crates.io" | "Packagist" | "RubyGems";

export interface Dependency {
  name: string;
  ecosystem: Ecosystem;
  /** Version spec as written in the manifest, e.g. "^4.17.1". */
  spec: string | null;
  /** Lowest concrete version the spec allows, when it can be worked out. */
  version: string | null;
  dev: boolean;
  manifest: string;
  line: number | null;
}

/** Network results for dependencies, gathered outside the pure passes. */
export interface DependencyIntel {
  latest: Record<string, string>; // key: `${ecosystem}:${name}`
  licenses: Record<string, string>; // key: `${ecosystem}:${name}`
  vulns: Record<string, string[]>; // key: `${ecosystem}:${name}@${version}` -> vuln ids
  registryChecked: boolean;
  osvChecked: boolean;
}

// ---------------------------------------------------------------------------
// Output
// ---------------------------------------------------------------------------

export interface ScanCoverage {
  filesInTree: number;
  filesRead: number;
  eligibleFiles: number;
  sampled: boolean;
  /** What the scan did and did not check, shown on every report. */
  checked: string[];
  notChecked: string[];
}

export interface HygieneSignals {
  readme: { path: string | null; length: number; hasSetup: boolean; hasUsage: boolean };
  tests: { present: boolean; paths: string[] };
  ci: { present: boolean; paths: string[] };
  daysSinceLastPush: number;
  stars: number;
  forks: number;
  openIssues: number;
  recentCommits: number;
}

export interface LicenseInfo {
  /** SPDX id from the LICENSE file, when recognised. */
  fileLicense: string | null;
  filePath: string | null;
  manifestLicenses: { path: string; license: string }[];
}

/** A fact the listing model may cite by id. */
export interface Fact {
  id: string;
  text: string;
}

export interface ScanReport {
  version: 1;
  repo: {
    owner: string;
    name: string;
    fullName: string;
    url: string;
    description: string | null;
    commitSha: string;
    defaultBranch: string;
    pushedAt: string;
    stars: number;
    forks: number;
  };
  stack: string[];
  /** Scanner's category guess (v0.5.0). Missing on older reports. */
  suggestedCategory?: string;
  languages: Record<string, number>;
  license: LicenseInfo;
  hygiene: HygieneSignals;
  dependencies: { total: number; manifests: string[]; outdated: number; vulnerable: number };
  coverage: ScanCoverage;
  findings: Finding[];
  facts: Fact[];
  /** Model context: redacted README start and a sample of paths. Untrusted text. */
  context: { readmeExcerpt: string; samplePaths: string[] };
  scannedAt: string;
}

export type Verdict = "revive" | "sell" | "archive";
export type Confidence = "high" | "medium" | "low";
