import { and, count, countDistinct, eq, isNotNull, isNull } from "drizzle-orm";
import { db } from "@/db";
import { findings, listings, scans } from "@/db/schema";

// Live platform numbers (pattern from Acquire.com's homepage), from real data
// only. Each number appears once it passes a threshold, so a new deployment
// never shows "0 projects listed". Fails quietly if the database is down.

export const STAT_THRESHOLDS = { repos: 25, secrets: 10, listings: 5 } as const;

export interface PlatformCounts {
  repos: number;
  secrets: number;
  listings: number;
}

export function visibleStats(c: PlatformCounts): { value: string; label: string }[] {
  const fmt = (n: number) => n.toLocaleString("en-US");
  return [
    c.repos >= STAT_THRESHOLDS.repos ? { value: fmt(c.repos), label: "repos scanned" } : null,
    c.secrets >= STAT_THRESHOLDS.secrets ? { value: fmt(c.secrets), label: "leaked secrets caught before a sale" } : null,
    c.listings >= STAT_THRESHOLDS.listings ? { value: fmt(c.listings), label: "projects listed" } : null,
  ].filter((x): x is { value: string; label: string } => x !== null);
}

async function counts(): Promise<PlatformCounts | null> {
  try {
    const [[r], [s], [l]] = await Promise.all([
      db.select({ n: countDistinct(scans.repoId) }).from(scans).where(eq(scans.fromCache, false)),
      db
        .select({ n: count() })
        .from(findings)
        .innerJoin(scans, eq(scans.id, findings.scanId))
        .where(and(eq(findings.category, "secrets"), eq(scans.fromCache, false))),
      db.select({ n: count() }).from(listings).where(and(isNotNull(listings.publishedAt), isNull(listings.takenDownAt))),
    ]);
    return { repos: Number(r.n), secrets: Number(s.n), listings: Number(l.n) };
  } catch {
    return null;
  }
}

export async function PlatformStats() {
  const c = await counts();
  const stats = c ? visibleStats(c) : [];
  if (stats.length === 0) return null;
  return (
    <section aria-label="Graveyard Broker in numbers" className="border-y border-bone-muted/15 bg-slate-raised/60">
      <dl className="mx-auto flex w-full max-w-6xl flex-wrap justify-center gap-x-16 gap-y-6 px-6 py-8 text-center">
        {stats.map((s) => (
          <div key={s.label} className="flex flex-col">
            <dt className="order-2 text-sm text-bone-muted">{s.label}</dt>
            <dd className="order-1 font-display text-3xl font-semibold">{s.value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
