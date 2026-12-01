// FR-06 dependency pass. Parsing and finding generation are pure; registry and
// OSV lookups happen in deps-intel.ts and arrive here as DependencyIntel.

import semver from "semver";
import { COPYLEFT, isStrongCopyleft, normaliseLicense } from "./license";
import type { Dependency, DependencyIntel, Ecosystem, Finding } from "./types";

function lineOf(content: string, needle: string): number | null {
  const idx = content.split(/\r?\n/).findIndex((l) => l.includes(needle));
  return idx >= 0 ? idx + 1 : null;
}

function minVersion(spec: string | null): string | null {
  if (!spec) return null;
  try {
    const v = semver.minVersion(spec);
    if (v) return v.version;
  } catch {
    // fall through
  }
  return semver.coerce(spec)?.version ?? null;
}

function parsePackageJson(path: string, content: string): Dependency[] {
  const j = JSON.parse(content) as Record<string, Record<string, string> | undefined>;
  const out: Dependency[] = [];
  for (const [field, dev] of [
    ["dependencies", false],
    ["devDependencies", true],
  ] as const) {
    for (const [name, spec] of Object.entries(j[field] ?? {})) {
      if (typeof spec !== "string" || /^(file|link|workspace|git|github|http)/.test(spec)) continue;
      out.push({ name, ecosystem: "npm", spec, version: minVersion(spec), dev, manifest: path, line: lineOf(content, `"${name}"`) });
    }
  }
  return out;
}

function parseRequirements(path: string, content: string): Dependency[] {
  const out: Dependency[] = [];
  content.split(/\r?\n/).forEach((raw, i) => {
    const line = raw.replace(/#.*/, "").trim();
    if (!line || line.startsWith("-")) return;
    const m = /^([A-Za-z0-9][A-Za-z0-9._-]*)(?:\[[^\]]*\])?\s*(==|>=|~=|<=|>|<|!=)?\s*([0-9][^\s,;]*)?/.exec(line);
    if (!m) return;
    const version = m[3] ? (semver.coerce(m[3])?.version ?? null) : null;
    out.push({
      name: m[1].toLowerCase(),
      ecosystem: "PyPI",
      spec: m[2] && m[3] ? `${m[2]}${m[3]}` : null,
      version: m[2] === "==" || m[2] === ">=" || m[2] === "~=" ? version : null,
      dev: /dev|test/i.test(path),
      manifest: path,
      line: i + 1,
    });
  });
  return out;
}

function parseGoMod(path: string, content: string): Dependency[] {
  const out: Dependency[] = [];
  let inBlock = false;
  content.split(/\r?\n/).forEach((raw, i) => {
    const line = raw.replace(/\/\/.*/, "").trim();
    if (line.startsWith("require (")) return void (inBlock = true);
    if (inBlock && line === ")") return void (inBlock = false);
    const m = (inBlock ? /^(\S+)\s+(v\S+)/ : /^require\s+(\S+)\s+(v\S+)/).exec(line);
    if (m && (inBlock || line.startsWith("require"))) {
      out.push({ name: m[1], ecosystem: "Go", spec: m[2], version: m[2].replace(/^v/, ""), dev: false, manifest: path, line: i + 1 });
    }
  });
  return out;
}

function parseCargo(path: string, content: string): Dependency[] {
  const out: Dependency[] = [];
  let section = "";
  content.split(/\r?\n/).forEach((raw, i) => {
    const line = raw.replace(/#.*/, "").trim();
    const s = /^\[([^\]]+)\]$/.exec(line);
    if (s) return void (section = s[1]);
    if (!/^(dev-|build-)?dependencies$/.test(section)) return;
    const m = /^([A-Za-z0-9_-]+)\s*=\s*(?:"([^"]+)"|\{[^}]*version\s*=\s*"([^"]+)")/.exec(line);
    if (!m) return;
    const spec = m[2] ?? m[3];
    out.push({ name: m[1], ecosystem: "crates.io", spec, version: minVersion(spec), dev: section !== "dependencies", manifest: path, line: i + 1 });
  });
  return out;
}

function parseComposer(path: string, content: string): Dependency[] {
  const j = JSON.parse(content) as Record<string, Record<string, string> | undefined>;
  const out: Dependency[] = [];
  for (const [field, dev] of [
    ["require", false],
    ["require-dev", true],
  ] as const) {
    for (const [name, spec] of Object.entries(j[field] ?? {})) {
      if (name === "php" || name.startsWith("ext-") || !name.includes("/")) continue;
      out.push({ name, ecosystem: "Packagist", spec, version: minVersion(spec.split("|")[0]), dev, manifest: path, line: lineOf(content, `"${name}"`) });
    }
  }
  return out;
}

function parseGemfile(path: string, content: string): Dependency[] {
  const out: Dependency[] = [];
  content.split(/\r?\n/).forEach((raw, i) => {
    const m = /^\s*gem\s+["']([^"']+)["'](?:\s*,\s*["']([^"']+)["'])?/.exec(raw);
    if (!m) return;
    out.push({ name: m[1], ecosystem: "RubyGems", spec: m[2] ?? null, version: m[2] ? (semver.coerce(m[2])?.version ?? null) : null, dev: false, manifest: path, line: i + 1 });
  });
  return out;
}

/** PEP 621 ([project] dependencies arrays) and Poetry ([tool.poetry.*dependencies] tables). */
function parsePyproject(path: string, content: string): Dependency[] {
  const out: Dependency[] = [];
  const lines = content.split(/\r?\n/);
  let section = "";
  let inArray: { dev: boolean } | null = null;
  const pep508 = (raw: string, line: number, dev: boolean) => {
    const m = /^\s*([A-Za-z0-9][A-Za-z0-9._-]*)\s*(?:\[[^\]]*\])?\s*(==|>=|~=|<=|>|<|!=)?\s*([0-9][^\s,;"']*)?/.exec(raw);
    if (!m) return;
    const version = m[3] ? (semver.coerce(m[3])?.version ?? null) : null;
    out.push({
      name: m[1].toLowerCase(),
      ecosystem: "PyPI",
      spec: m[2] && m[3] ? `${m[2]}${m[3]}` : null,
      version: m[2] === "==" || m[2] === ">=" || m[2] === "~=" ? version : null,
      dev,
      manifest: path,
      line,
    });
  };
  lines.forEach((raw, i) => {
    const line = raw.replace(/\s+#.*$/, "").trim();
    const s = /^\[([^\]]+)\]$/.exec(line);
    if (s) {
      section = s[1].trim();
      inArray = null;
      return;
    }
    if (inArray) {
      for (const q of line.matchAll(/["']([^"']+)["']/g)) pep508(q[1], i + 1, inArray.dev);
      if (line.includes("]")) inArray = null;
      return;
    }
    // [project] dependencies = [ ... ]  and  [project.optional-dependencies] name = [ ... ]
    const arr = /^([A-Za-z0-9_-]+)\s*=\s*\[(.*)$/.exec(line);
    if (arr && (section === "project" ? arr[1] === "dependencies" : section === "project.optional-dependencies" || section === "dependency-groups")) {
      const dev = section !== "project";
      for (const q of arr[2].matchAll(/["']([^"']+)["']/g)) pep508(q[1], i + 1, dev);
      if (!arr[2].includes("]")) inArray = { dev };
      return;
    }
    // Poetry: name = "^1.2" or name = { version = "^1.2" }
    const poetry = /^tool\.poetry\.(?:group\.[^.]+\.)?(dev-)?dependencies$/.exec(section);
    if (poetry) {
      const m = /^([A-Za-z0-9][A-Za-z0-9._-]*)\s*=\s*(?:"([^"]+)"|\{[^}]*version\s*=\s*"([^"]+)")/.exec(line);
      if (!m || m[1].toLowerCase() === "python") return;
      const spec = m[2] ?? m[3];
      out.push({
        name: m[1].toLowerCase(),
        ecosystem: "PyPI",
        spec,
        version: minVersion(spec.replace(/^\^|^~/, "")),
        dev: Boolean(poetry[1]) || section.includes(".group."),
        manifest: path,
        line: i + 1,
      });
    }
  });
  return out;
}

const PARSERS: Record<string, (path: string, content: string) => Dependency[]> = {
  "pyproject.toml": parsePyproject,
  "package.json": parsePackageJson,
  "requirements.txt": parseRequirements,
  "go.mod": parseGoMod,
  "Cargo.toml": parseCargo,
  "composer.json": parseComposer,
  Gemfile: parseGemfile,
};

export interface ParsedDeps {
  dependencies: Dependency[];
  manifests: string[];
  findings: Finding[];
}

export function parseManifests(files: Record<string, string>): ParsedDeps {
  const dependencies: Dependency[] = [];
  const manifests: string[] = [];
  const findings: Finding[] = [];
  for (const [path, content] of Object.entries(files)) {
    const base = path.split("/").pop() ?? "";
    const parser = PARSERS[base];
    if (!parser) continue;
    manifests.push(path);
    try {
      dependencies.push(...parser(path, content));
    } catch {
      findings.push({
        id: `dep-parse-${manifests.length}`,
        category: "dependencies",
        severity: "medium",
        title: `${path} could not be parsed`,
        evidence: { path, line: null, rule: "manifest-parse-error" },
        fix: "Fix the syntax in this manifest so installs work and buyers can see what the project depends on.",
        effort: "small",
      });
    }
  }
  return { dependencies, manifests, findings };
}

export const depKey = (d: { ecosystem: Ecosystem; name: string }) => `${d.ecosystem}:${d.name}`;
export const vulnKey = (d: { ecosystem: Ecosystem; name: string; version: string | null }) =>
  `${d.ecosystem}:${d.name}@${d.version}`;

function majorsBehind(current: string | null, latest: string | undefined): number {
  if (!current || !latest) return 0;
  const c = semver.coerce(current);
  const l = semver.coerce(latest);
  if (!c || !l) return 0;
  // 0.x releases: treat a minor bump as a major one.
  if (c.major === 0 && l.major === 0) return Math.max(0, l.minor - c.minor > 0 ? 1 : 0);
  return Math.max(0, l.major - c.major);
}

const MAX_PER_KIND = 15;

export function dependencyFindings(
  deps: Dependency[],
  intel: DependencyIntel,
  repoLicense: string | null,
): { findings: Finding[]; outdated: number; vulnerable: number } {
  const findings: Finding[] = [];
  let n = 0;
  const vulnerable = deps.filter((d) => (intel.vulns[vulnKey(d)]?.length ?? 0) > 0);
  const outdated = deps.filter((d) => majorsBehind(d.version, intel.latest[depKey(d)]) > 0);

  for (const d of vulnerable.slice(0, MAX_PER_KIND)) {
    const ids = intel.vulns[vulnKey(d)];
    findings.push({
      id: `dep-${++n}`,
      category: "dependencies",
      severity: d.dev ? "medium" : "high",
      title: `${d.name}@${d.version} has ${ids.length} known ${ids.length === 1 ? "vulnerability" : "vulnerabilities"} (${ids.slice(0, 3).join(", ")}${ids.length > 3 ? ", …" : ""})`,
      evidence: { path: d.manifest, line: d.line, rule: "osv-vulnerability" },
      fix: `Upgrade ${d.name} to a patched version${intel.latest[depKey(d)] ? ` (latest is ${intel.latest[depKey(d)]})` : ""} and re-run the tests.`,
      effort: "medium",
    });
  }

  const outdatedOnly = outdated.filter((d) => !vulnerable.includes(d));
  for (const d of outdatedOnly.slice(0, MAX_PER_KIND)) {
    const behind = majorsBehind(d.version, intel.latest[depKey(d)]);
    findings.push({
      id: `dep-${++n}`,
      category: "dependencies",
      severity: behind >= 2 && !d.dev ? "medium" : "low",
      title: `${d.name} is ${behind} major ${behind === 1 ? "version" : "versions"} behind (${d.spec ?? d.version} → ${intel.latest[depKey(d)]})`,
      evidence: { path: d.manifest, line: d.line, rule: "outdated-major" },
      fix: `Upgrade ${d.name} to ${intel.latest[depKey(d)]}, check its changelog for breaking changes, and re-run the tests.`,
      effort: behind >= 2 ? "medium" : "small",
    });
  }
  if (outdatedOnly.length > MAX_PER_KIND) {
    findings.push({
      id: `dep-${++n}`,
      category: "dependencies",
      severity: "low",
      title: `${outdatedOnly.length - MAX_PER_KIND} more outdated packages not listed`,
      evidence: { path: outdatedOnly[MAX_PER_KIND].manifest, line: null, rule: "outdated-major" },
      fix: "Run your package manager's outdated command and upgrade in small batches.",
      effort: "medium",
    });
  }

  // License conflicts: a strong-copyleft dependency inside a permissively licensed repo.
  if (repoLicense && !COPYLEFT.has(repoLicense)) {
    const conflicts = deps.filter((d) => {
      const lic = intel.licenses[depKey(d)];
      return !d.dev && lic && isStrongCopyleft(normaliseLicense(lic));
    });
    for (const d of conflicts.slice(0, 5)) {
      findings.push({
        id: `dep-${++n}`,
        category: "license",
        severity: "high",
        title: `${d.name} is ${intel.licenses[depKey(d)]}, which conflicts with this repo's ${repoLicense} license`,
        evidence: { path: d.manifest, line: d.line, rule: "dependency-license-conflict" },
        fix: `Replace ${d.name} with a permissively licensed alternative, or relicense the project. A buyer cannot ship it as closed source while it depends on ${intel.licenses[depKey(d)]} code.`,
        effort: "large",
      });
    }
  }

  return { findings, outdated: outdated.length, vulnerable: vulnerable.length };
}
