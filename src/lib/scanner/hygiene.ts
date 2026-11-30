// FR-07 hygiene pass: README, setup instructions, tests, CI and activity.

import type { Finding, HygieneSignals, RepoSnapshot } from "./types";

const TEST_PATH =
  /(^|\/)(tests?|__tests__|spec|specs|e2e|cypress|playwright)\/|(\.|_)(test|spec)\.[a-z0-9]+$|(^|\/)test_[^/]+\.py$|_test\.go$|Tests?\.(cs|java|kt|swift)$/i;
const CI_PATH =
  /^(\.github\/workflows\/[^/]+\.ya?ml|\.gitlab-ci\.yml|\.circleci\/config\.yml|\.travis\.yml|azure-pipelines\.yml|Jenkinsfile|bitbucket-pipelines\.yml|\.drone\.yml)$/;
const SETUP_HEADING = /^#{1,4}\s*(install(ation)?|setup|set up|getting started|quick ?start|running( locally)?|development|build(ing)?|requirements|prerequisites)\b/im;
const SETUP_COMMAND = /\b(npm (install|i|ci|run)|yarn( install)?|pnpm (install|i)|pip install|poetry install|go (build|run|install)|cargo (build|run)|composer install|bundle install|docker( compose|-compose)? up|make\b|mvn |gradle)/i;
const USAGE_HEADING = /^#{1,4}\s*(usage|how to use|examples?|features|demo)\b/im;

export function daysBetween(fromIso: string, now: Date): number {
  return Math.max(0, Math.floor((now.getTime() - new Date(fromIso).getTime()) / 86_400_000));
}

export function scanHygiene(snapshot: RepoSnapshot, now: Date): { signals: HygieneSignals; findings: Finding[] } {
  const { meta, tree, files } = snapshot;
  const readmePath = Object.keys(files).find((p) => !p.includes("/") && /^readme(\.|$)/i.test(p)) ?? null;
  const readme = readmePath ? files[readmePath] : "";
  const testPaths = tree.map((t) => t.path).filter((p) => TEST_PATH.test(p));
  const ciPaths = tree.map((t) => t.path).filter((p) => CI_PATH.test(p));

  const signals: HygieneSignals = {
    readme: {
      path: readmePath,
      length: readme.trim().length,
      hasSetup: SETUP_HEADING.test(readme) || SETUP_COMMAND.test(readme),
      hasUsage: USAGE_HEADING.test(readme),
    },
    tests: { present: testPaths.length > 0, paths: testPaths.slice(0, 5) },
    ci: { present: ciPaths.length > 0, paths: ciPaths.slice(0, 5) },
    daysSinceLastPush: daysBetween(meta.pushedAt, now),
    stars: meta.stars,
    forks: meta.forks,
    openIssues: meta.openIssues,
    recentCommits: meta.recentCommits,
  };

  const findings: Finding[] = [];
  let n = 0;
  const id = (p: string) => `${p}-${++n}`;

  if (!readmePath) {
    findings.push({
      id: id("doc"),
      category: "docs",
      severity: "high",
      title: "No README",
      evidence: { path: null, line: null, rule: "missing-readme" },
      fix: "Add a README that says what the project does, who it is for, and how to run it.",
      effort: "small",
    });
  } else {
    if (signals.readme.length < 400) {
      findings.push({
        id: id("doc"),
        category: "docs",
        severity: "medium",
        title: `README is very short (${signals.readme.length} characters)`,
        evidence: { path: readmePath, line: 1, rule: "thin-readme" },
        fix: "Expand the README: purpose, features, screenshots and the current state of the project.",
        effort: "small",
      });
    }
    if (!signals.readme.hasSetup) {
      findings.push({
        id: id("doc"),
        category: "docs",
        severity: "medium",
        title: "README has no setup instructions",
        evidence: { path: readmePath, line: null, rule: "missing-setup-instructions" },
        fix: "Add an Install or Getting started section with the exact commands to run the project from a fresh clone.",
        effort: "small",
      });
    }
  }

  if (!signals.tests.present) {
    findings.push({
      id: id("test"),
      category: "tests",
      severity: "medium",
      title: "No tests found",
      evidence: { path: null, line: null, rule: "missing-tests" },
      fix: "Add a few tests for the core flows. Buyers use them to check the code works before they pay.",
      effort: "medium",
    });
  }
  if (!signals.ci.present) {
    findings.push({
      id: id("test"),
      category: "tests",
      severity: "low",
      title: "No CI configuration",
      evidence: { path: null, line: null, rule: "missing-ci" },
      fix: "Add a CI workflow (for example .github/workflows/ci.yml) that installs, builds and runs the tests.",
      effort: "small",
    });
  }

  if (signals.daysSinceLastPush > 730) {
    findings.push({
      id: id("act"),
      category: "activity",
      severity: "low",
      title: `No commits for ${Math.floor(signals.daysSinceLastPush / 365)} years`,
      evidence: { path: null, line: null, rule: "inactive-repo" },
      fix: "Say in the listing when work stopped and why. Buyers expect stale dependencies in an older project.",
      effort: "small",
    });
  }
  if (meta.archived) {
    findings.push({
      id: id("act"),
      category: "activity",
      severity: "low",
      title: "Repo is archived on GitHub",
      evidence: { path: null, line: null, rule: "archived-repo" },
      fix: "Unarchive the repo before transferring it, so the buyer can push to it.",
      effort: "small",
    });
  }

  return { signals, findings };
}
