import "server-only";
import { depKey, vulnKey } from "./deps";
import type { Dependency, DependencyIntel } from "./types";

// Network side of FR-06: latest versions and licenses from package registries,
// and known vulnerabilities from OSV (https://osv.dev, free, no key, batch API
// up to 1000 queries per request). Every lookup is best effort: a failure marks
// that check as not done instead of failing the scan.

const MAX_LOOKUPS = 80;
const TIMEOUT_MS = 6_000;

async function getJson(url: string): Promise<unknown | null> {
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": "graveyard-broker", Accept: "application/json" },
      signal: AbortSignal.timeout(TIMEOUT_MS),
      cache: "no-store",
    });
    return res.ok ? await res.json() : null;
  } catch {
    return null;
  }
}

async function registryInfo(d: Dependency): Promise<{ latest?: string; license?: string } | null> {
  const n = encodeURIComponent(d.name);
  switch (d.ecosystem) {
    case "npm": {
      const j = (await getJson(`https://registry.npmjs.org/${d.name.replace("/", "%2F")}/latest`)) as {
        version?: string;
        license?: string | { type?: string };
      } | null;
      const lic = typeof j?.license === "string" ? j.license : j?.license?.type;
      return j ? { latest: j.version, license: lic } : null;
    }
    case "PyPI": {
      const j = (await getJson(`https://pypi.org/pypi/${n}/json`)) as { info?: { version?: string; license?: string } } | null;
      return j ? { latest: j.info?.version, license: j.info?.license?.slice(0, 60) } : null;
    }
    case "crates.io": {
      const j = (await getJson(`https://crates.io/api/v1/crates/${n}`)) as { crate?: { max_stable_version?: string } } | null;
      return j ? { latest: j.crate?.max_stable_version } : null;
    }
    case "Go": {
      const j = (await getJson(`https://proxy.golang.org/${d.name.toLowerCase()}/@latest`)) as { Version?: string } | null;
      return j ? { latest: j.Version?.replace(/^v/, "") } : null;
    }
    case "RubyGems": {
      const j = (await getJson(`https://rubygems.org/api/v1/versions/${n}/latest.json`)) as { version?: string } | null;
      return j ? { latest: j.version } : null;
    }
    case "Packagist": {
      const j = (await getJson(`https://repo.packagist.org/p2/${d.name}.json`)) as {
        packages?: Record<string, { version_normalized?: string; version?: string; license?: string[] }[]>;
      } | null;
      const versions = j?.packages?.[d.name] ?? [];
      const stable = versions.find((v) => v.version && !/dev|alpha|beta|rc/i.test(v.version));
      return j ? { latest: stable?.version?.replace(/^v/, ""), license: stable?.license?.[0] } : null;
    }
  }
}

async function osvBatch(deps: Dependency[]): Promise<Record<string, string[]> | null> {
  const queried = deps.filter((d) => d.version);
  if (queried.length === 0) return {};
  try {
    const res = await fetch("https://api.osv.dev/v1/querybatch", {
      method: "POST",
      headers: { "Content-Type": "application/json", "User-Agent": "graveyard-broker" },
      body: JSON.stringify({
        queries: queried.map((d) => ({ package: { name: d.name, ecosystem: d.ecosystem }, version: d.version })),
      }),
      signal: AbortSignal.timeout(10_000),
      cache: "no-store",
    });
    if (!res.ok) return null;
    const j = (await res.json()) as { results?: { vulns?: { id: string }[] }[] };
    const out: Record<string, string[]> = {};
    j.results?.forEach((r, i) => {
      const ids = (r.vulns ?? []).map((v) => v.id);
      if (ids.length) out[vulnKey(queried[i])] = ids;
    });
    return out;
  } catch {
    return null;
  }
}

export async function gatherDependencyIntel(deps: Dependency[]): Promise<DependencyIntel> {
  // Runtime dependencies first, then dev; one lookup per package name.
  const unique = new Map<string, Dependency>();
  for (const d of [...deps.filter((x) => !x.dev), ...deps.filter((x) => x.dev)]) {
    if (!unique.has(depKey(d))) unique.set(depKey(d), d);
  }
  const targets = [...unique.values()].slice(0, MAX_LOOKUPS);

  const [registry, vulns] = await Promise.all([
    Promise.all(targets.map(async (d) => [depKey(d), await registryInfo(d)] as const)),
    osvBatch(targets),
  ]);

  const latest: Record<string, string> = {};
  const licenses: Record<string, string> = {};
  let anyRegistry = false;
  for (const [key, info] of registry) {
    if (!info) continue;
    anyRegistry = true;
    if (info.latest) latest[key] = info.latest;
    if (info.license) licenses[key] = info.license;
  }
  return {
    latest,
    licenses,
    vulns: vulns ?? {},
    registryChecked: targets.length === 0 || anyRegistry,
    osvChecked: vulns !== null,
  };
}
