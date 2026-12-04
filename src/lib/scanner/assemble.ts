// Assemble step: run every pure pass and merge the output into one report.
// No network here: dependency intel is passed in.

import { dependencyFindings, type ParsedDeps } from "./deps";
import { scanHygiene } from "./hygiene";
import { scanLicense } from "./license";
import { redactText, scanSecrets } from "./secrets";
import { suggestCategory } from "./category";
import { detectStack } from "./stack";
import type { DependencyIntel, Fact, Finding, RepoSnapshot, ScanReport } from "./types";

export function buildReport(
  snapshot: RepoSnapshot,
  parsed: ParsedDeps,
  intel: DependencyIntel,
  now: Date = new Date(),
): ScanReport {
  const { meta } = snapshot;
  const secrets = scanSecrets(snapshot.files, snapshot.tree);
  const license = scanLicense(snapshot.files);
  const hygiene = scanHygiene(snapshot, now);
  const repoLicense = license.info.fileLicense ?? license.info.manifestLicenses[0]?.license ?? null;
  const deps = dependencyFindings(parsed.dependencies, intel, repoLicense);
  const stack = detectStack(meta.languages, parsed.dependencies, parsed.manifests);

  const findings: Finding[] = [
    ...secrets,
    ...license.findings,
    ...parsed.findings,
    ...deps.findings,
    ...hygiene.findings,
  ];

  const checked = [
    "Committed secrets (pattern rules and an entropy check)",
    "License file and manifest license fields",
    `Dependency manifests (${parsed.manifests.length ? parsed.manifests.join(", ") : "none found"})`,
    "README, setup instructions, tests and CI",
    "Commit activity, stars and forks",
  ];
  const notChecked = [
    "Git history: secrets that were committed and later deleted are not checked",
    "Whether the code builds or the tests pass (nothing is executed)",
    "Code quality and architecture",
    "Transitive dependencies (only direct dependencies in manifests)",
  ];
  if (intel.registryChecked) checked.push("Latest versions from package registries");
  else notChecked.push("Latest dependency versions (package registries did not respond)");
  if (intel.osvChecked) checked.push("Known vulnerabilities from the OSV database");
  else notChecked.push("Known vulnerabilities (the OSV database did not respond)");
  if (snapshot.sampled) {
    notChecked.push(
      `Part of the repo: it was sampled, ${Object.keys(snapshot.files).length} of ${snapshot.eligibleFiles} text files were read. Manifests, licenses, config and env files, CI and top-level code are read first`,
    );
  }
  if (snapshot.treeTruncated) {
    notChecked.push("Files beyond GitHub's 100,000-entry listing limit");
  }

  const facts: Fact[] = [
    { id: "repo.name", text: `Repo ${meta.fullName}` },
    meta.description ? { id: "repo.description", text: `GitHub description: ${meta.description}` } : null,
    { id: "repo.stars", text: `${meta.stars} stars and ${meta.forks} forks on GitHub` },
    { id: "repo.activity", text: `Last push ${hygiene.signals.daysSinceLastPush} days ago; ${meta.recentCommits} commits in the last 90 days` },
    { id: "repo.created", text: `Repo created ${meta.createdAt.slice(0, 10)}` },
    stack.length ? { id: "stack", text: `Stack: ${stack.join(", ")}` } : null,
    { id: "files", text: `${snapshot.tree.length} files in the repo` },
    repoLicense ? { id: "license", text: `License: ${repoLicense}` } : { id: "license", text: "No license found" },
    { id: "tests", text: hygiene.signals.tests.present ? "Tests are present" : "No tests found" },
    { id: "ci", text: hygiene.signals.ci.present ? "CI configuration is present" : "No CI configuration" },
    {
      id: "readme",
      text: hygiene.signals.readme.path
        ? `README present${hygiene.signals.readme.hasSetup ? " with setup instructions" : " without setup instructions"}`
        : "No README",
    },
    { id: "deps", text: `${parsed.dependencies.length} direct dependencies; ${deps.outdated} a major version behind; ${deps.vulnerable} with known vulnerabilities` },
    ...meta.topics.slice(0, 8).map((t, i) => ({ id: `topic.${i}`, text: `GitHub topic: ${t}` })),
    ...findings.map((f) => ({ id: `finding.${f.id}`, text: `${f.severity} finding: ${f.title}` })),
  ].filter((f): f is Fact => f !== null);

  return {
    version: 1,
    repo: {
      owner: meta.owner,
      name: meta.name,
      fullName: meta.fullName,
      url: `https://github.com/${meta.fullName}`,
      description: meta.description,
      commitSha: meta.commitSha,
      defaultBranch: meta.defaultBranch,
      pushedAt: meta.pushedAt,
      stars: meta.stars,
      forks: meta.forks,
    },
    stack,
    suggestedCategory: suggestCategory(snapshot.tree.map((t) => t.path), snapshot.files, parsed.dependencies, meta.languages),
    languages: meta.languages,
    license: license.info,
    hygiene: hygiene.signals,
    dependencies: {
      total: parsed.dependencies.length,
      manifests: parsed.manifests,
      outdated: deps.outdated,
      vulnerable: deps.vulnerable,
    },
    coverage: {
      filesInTree: snapshot.tree.length,
      filesRead: Object.keys(snapshot.files).length,
      eligibleFiles: snapshot.eligibleFiles,
      sampled: snapshot.sampled,
      checked,
      notChecked,
    },
    findings,
    facts,
    context: {
      readmeExcerpt: hygiene.signals.readme.path
        ? redactText(snapshot.files[hygiene.signals.readme.path].slice(0, 3000))
        : "",
      samplePaths: snapshot.tree
        .map((t) => t.path)
        .filter((p) => !p.includes("node_modules/"))
        .slice(0, 80),
    },
    scannedAt: now.toISOString(),
  };
}
