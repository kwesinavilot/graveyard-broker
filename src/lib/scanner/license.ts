// FR-05 license pass. Recognises common licenses from LICENSE text and reads
// manifest license fields. Dependency license conflicts are checked in deps.ts.

import type { Finding, LicenseInfo } from "./types";

const LICENSE_FILE = /^(license|licence|copying|unlicense)(\.(md|txt|rst))?$/i;

const SIGNATURES: { id: string; test: (t: string) => boolean }[] = [
  { id: "AGPL-3.0", test: (t) => t.includes("gnu affero general public license") },
  { id: "LGPL-3.0", test: (t) => t.includes("gnu lesser general public license") && t.includes("version 3") },
  { id: "LGPL-2.1", test: (t) => t.includes("gnu lesser general public license") || t.includes("gnu library general public license") },
  { id: "GPL-3.0", test: (t) => t.includes("gnu general public license") && t.includes("version 3") },
  { id: "GPL-2.0", test: (t) => t.includes("gnu general public license") && t.includes("version 2") },
  { id: "MPL-2.0", test: (t) => t.includes("mozilla public license") },
  { id: "Apache-2.0", test: (t) => t.includes("apache license") && t.includes("version 2.0") },
  { id: "MIT", test: (t) => t.includes("permission is hereby granted, free of charge") },
  { id: "ISC", test: (t) => t.includes("permission to use, copy, modify, and/or distribute this software") },
  {
    id: "BSD-3-Clause",
    test: (t) => t.includes("redistribution and use in source and binary forms") && t.includes("neither the name"),
  },
  { id: "BSD-2-Clause", test: (t) => t.includes("redistribution and use in source and binary forms") },
  { id: "Unlicense", test: (t) => t.includes("this is free and unencumbered software") },
  { id: "CC0-1.0", test: (t) => t.includes("cc0 1.0") || t.includes("creative commons zero") },
];

export const COPYLEFT = new Set(["GPL-2.0", "GPL-3.0", "AGPL-3.0", "LGPL-2.1", "LGPL-3.0", "MPL-2.0"]);
const STRONG_COPYLEFT = /\b(A?GPL)(-[23]\.0)?/i;

export function identifyLicense(text: string): string | null {
  const t = text.toLowerCase().replace(/\s+/g, " ");
  return SIGNATURES.find((s) => s.test(t))?.id ?? null;
}

/** Normalise "MIT License", "Apache 2.0", "GPL-3.0-only" etc. to a short SPDX-ish id. */
export function normaliseLicense(value: string): string {
  const v = value.trim();
  const l = v.toLowerCase();
  if (/^mit\b/.test(l)) return "MIT";
  if (l.includes("apache")) return "Apache-2.0";
  if (l.includes("agpl")) return "AGPL-3.0";
  if (l.includes("lgpl")) return l.includes("3") ? "LGPL-3.0" : "LGPL-2.1";
  if (l.includes("gpl")) return l.includes("3") ? "GPL-3.0" : "GPL-2.0";
  if (l.includes("bsd-3") || l.includes("bsd 3")) return "BSD-3-Clause";
  if (l.includes("bsd")) return "BSD-2-Clause";
  if (l.includes("mpl")) return "MPL-2.0";
  if (/^isc\b/.test(l)) return "ISC";
  if (l.includes("unlicense")) return "Unlicense";
  return v;
}

export function isStrongCopyleft(id: string): boolean {
  return STRONG_COPYLEFT.test(id) && !/lgpl/i.test(id);
}

function manifestLicenses(files: Record<string, string>): { path: string; license: string }[] {
  const out: { path: string; license: string }[] = [];
  for (const [path, content] of Object.entries(files)) {
    if (path.includes("/")) continue; // root manifests only
    try {
      if (path === "package.json" || path === "composer.json") {
        const j = JSON.parse(content) as { license?: unknown };
        const lic = Array.isArray(j.license) ? j.license.join(" OR ") : j.license;
        if (typeof lic === "string" && lic) out.push({ path, license: normaliseLicense(lic) });
      } else if (path === "Cargo.toml" || path === "pyproject.toml") {
        const m = /^\s*license\s*=\s*(?:"([^"]+)"|\{\s*text\s*=\s*"([^"]+)")/m.exec(content);
        const lic = m?.[1] ?? m?.[2];
        if (lic) out.push({ path, license: normaliseLicense(lic) });
      }
    } catch {
      // Malformed manifest: the deps pass reports it.
    }
  }
  return out;
}

export function scanLicense(files: Record<string, string>): { info: LicenseInfo; findings: Finding[] } {
  const licensePath = Object.keys(files)
    .filter((p) => !p.includes("/") && LICENSE_FILE.test(p))
    .sort()[0];
  const fileLicense = licensePath ? identifyLicense(files[licensePath]) : null;
  const manifests = manifestLicenses(files);
  const info: LicenseInfo = { fileLicense, filePath: licensePath ?? null, manifestLicenses: manifests };
  const findings: Finding[] = [];
  let n = 0;
  const id = () => `lic-${++n}`;

  if (!licensePath && manifests.length === 0) {
    findings.push({
      id: id(),
      category: "license",
      severity: "high",
      title: "No license found",
      evidence: { path: null, line: null, rule: "missing-license" },
      fix: "Add a LICENSE file at the repo root. Without one, a buyer cannot tell what rights they get, and others cannot legally reuse the code.",
      effort: "small",
    });
  } else if (!licensePath) {
    findings.push({
      id: id(),
      category: "license",
      severity: "medium",
      title: `License declared only in ${manifests[0].path}`,
      evidence: { path: manifests[0].path, line: null, rule: "license-file-missing" },
      fix: `Add a LICENSE file with the full ${manifests[0].license} text so the terms are unambiguous.`,
      effort: "small",
    });
  } else if (!fileLicense) {
    findings.push({
      id: id(),
      category: "license",
      severity: "medium",
      title: `License in ${licensePath} not recognised`,
      evidence: { path: licensePath, line: 1, rule: "unrecognised-license" },
      fix: "Use a standard license text (for example MIT or Apache-2.0) or state the terms plainly, so buyers know what they are getting.",
      effort: "small",
    });
  }

  const declared = new Set([fileLicense, ...manifests.map((m) => m.license)].filter(Boolean) as string[]);
  if (declared.size > 1) {
    findings.push({
      id: id(),
      category: "license",
      severity: "medium",
      title: `Conflicting licenses declared: ${[...declared].join(", ")}`,
      evidence: { path: licensePath ?? manifests[0]?.path ?? null, line: null, rule: "conflicting-license-declarations" },
      fix: "Pick one license and make the LICENSE file and every manifest say the same thing.",
      effort: "small",
    });
  }

  const main = fileLicense ?? manifests[0]?.license;
  if (main && COPYLEFT.has(main)) {
    findings.push({
      id: id(),
      category: "license",
      severity: isStrongCopyleft(main) ? "medium" : "low",
      title: `${main} license limits exclusive resale`,
      evidence: { path: licensePath ?? manifests[0]?.path ?? null, line: 1, rule: "copyleft-license" },
      fix: `Code already published under ${main} stays available under it. A buyer gets the copyright and future versions, not exclusivity over released code. Say this in the listing.`,
      effort: "small",
    });
  }

  return { info, findings };
}
