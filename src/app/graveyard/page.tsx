import { TombstoneIcon } from "@/components/decor";
import { desc, eq } from "drizzle-orm";
import { CardGridSkeleton, Reveal } from "@/components/skeleton";
import type { Metadata } from "next";
import Link from "next/link";
import { PendingLink } from "@/components/nav-link";
import { VerdictBadge } from "@/components/verdict-badge";
import { db } from "@/db";
import { listings, repos, scans } from "@/db/schema";
import { requireUser } from "@/lib/auth/session";
import { PIPELINE_LABELS } from "@/lib/listings";
import { readVisitorId } from "@/lib/request";
import { claimVisitorScans, type StoredScan } from "@/lib/scan-service";

export const metadata: Metadata = { title: "Your graveyard · Graveyard Broker", robots: { index: false } };

export default function GraveyardPage() {
  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-6 py-10">
      <h1 className="font-display text-3xl font-semibold">Your repos</h1>
      <p className="mt-1 text-sm text-bone-muted">
        Every repo you&apos;ve scanned, newest scan first. Published ones also appear in the{" "}
        <Link href="/marketplace" className="text-amber underline">
          marketplace
        </Link>
        .{" "}
        <Link href="/import" className="text-amber underline">
          Import repos from GitHub
        </Link>
      </p>
      <Reveal label="Digging up your repos" fallback={<div className="mt-6"><CardGridSkeleton count={6} tombstone /></div>}>
        <Tombstones />
      </Reveal>
    </main>
  );
}

async function Tombstones() {
  const user = await requireUser("/graveyard");
  await claimVisitorScans(user.id, await readVisitorId());
  const rows = await db
    .select({
      scanId: scans.id,
      repoId: scans.repoId,
      fullName: repos.fullName,
      verdict: scans.verdict,
      score: scans.score,
      reportJson: scans.reportJson,
      createdAt: scans.createdAt,
      listingStatus: listings.status,
    })
    .from(scans)
    .innerJoin(repos, eq(repos.id, scans.repoId))
    .leftJoin(listings, eq(listings.scanId, scans.id))
    .where(eq(scans.userId, user.id))
    .orderBy(desc(scans.createdAt))
    .limit(200);

  // Latest scan per repo.
  const seen = new Set<string>();
  const latest = rows.filter((r) => (seen.has(r.repoId) ? false : (seen.add(r.repoId), true)));

  if (latest.length === 0) {
    return (
      <p className="mt-8 text-bone-muted">
        Nothing buried here yet.{" "}
        <Link href="/" className="text-amber underline">
          Scan a repo
        </Link>
        .
      </p>
    );
  }

  return (
    <ul className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
      {latest.map((r) => {
        const report = (r.reportJson as StoredScan).report;
        const lastCommit = new Date(report.repo.pushedAt);
        return (
          <li key={r.scanId}>
            <PendingLink
              href={`/scans/${r.scanId}`}
              className="tombstone-reveal lift relative flex h-full flex-col items-center gap-3 overflow-hidden rounded-t-[4rem] border border-bone-muted/25 bg-slate-raised px-5 pb-6 pt-8 text-center hover:border-amber"
            >
              <TombstoneIcon className="h-7 w-7 text-bone-muted" />
              <span className="break-all font-display text-lg font-semibold">{report.repo.name}</span>
              <span className="font-mono text-[11px] text-bone-muted">{r.fullName}</span>
              <span className="text-xs italic text-bone-muted">
                Last commit {lastCommit.toLocaleDateString("en-GB", { month: "long", year: "numeric" })}
              </span>
              <VerdictBadge verdict={r.verdict} />
              <span className="text-sm">
                Readiness <span className="font-mono">{r.score}/100</span>
              </span>
              <span className="text-xs text-bone-muted">{r.listingStatus ? `Tracker: ${PIPELINE_LABELS[r.listingStatus]}` : "No listing"}</span>
            </PendingLink>
          </li>
        );
      })}
    </ul>
  );
}
