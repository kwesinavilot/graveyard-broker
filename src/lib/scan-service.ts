import "server-only";
import { and, desc, eq, gt, isNull, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { creditEvents, findings as findingsTable, freeScans, repos, scans, users } from "@/db/schema";
import { fetchRepoHead, fetchSnapshot, GitHubError } from "@/lib/github/client";
import { parseRepoUrl } from "@/lib/github/url";
import { buildReport } from "@/lib/scanner/assemble";
import { parseManifests } from "@/lib/scanner/deps";
import { gatherDependencyIntel } from "@/lib/scanner/deps-intel";
import type { ScanReport } from "@/lib/scanner/types";
import { decide, valueRange, type ValueRange, type VerdictResult } from "@/lib/verdict";

// Orchestrates one scan request: entitlement, cache (FR-19), the scanner
// pipeline, persistence and credit accounting (FR-15).

export interface StoredScan {
  report: ScanReport;
  verdict: VerdictResult;
  range: ValueRange;
}

export type ScanStep = "fetching" | "reading" | "dependencies" | "verdict" | "saving";

export type ScanEvent =
  | { type: "step"; step: ScanStep; message: string; filesRead?: number; filesInTree?: number }
  | { type: "done"; scanId: string; cached: boolean }
  | {
      type: "error";
      code:
        | "invalid_url"
        | "rate_limited"
        | "not_found"
        | "private"
        | "empty"
        | "upstream"
        | "needs_account"
        | "needs_credits"
        | "internal";
      message: string;
      retryAt?: string;
    };

export interface Viewer {
  userId: string | null;
  visitorId: string;
  ipHash: string;
}

type Entitlement = { kind: "cached" } | { kind: "free"; freeScanId: string } | { kind: "credit" };

async function hasUsedFreeScan(viewer: Viewer): Promise<boolean> {
  const conds = [eq(freeScans.visitorId, viewer.visitorId), eq(freeScans.ipHash, viewer.ipHash)];
  if (viewer.userId) conds.push(eq(freeScans.userId, viewer.userId));
  const [row] = await db.select({ id: freeScans.id }).from(freeScans).where(or(...conds)).limit(1);
  return Boolean(row);
}

/** Reserve the free scan or one credit before doing the work. */
async function reserve(viewer: Viewer): Promise<Entitlement | { kind: "none"; code: "needs_account" | "needs_credits" }> {
  if (!(await hasUsedFreeScan(viewer))) {
    const [row] = await db
      .insert(freeScans)
      .values({ visitorId: viewer.visitorId, ipHash: viewer.ipHash, userId: viewer.userId })
      .returning({ id: freeScans.id });
    return { kind: "free", freeScanId: row.id };
  }
  if (!viewer.userId) return { kind: "none", code: "needs_account" };
  const updated = await db
    .update(users)
    .set({ credits: sql`${users.credits} - 1` })
    .where(and(eq(users.id, viewer.userId), gt(users.credits, 0)))
    .returning({ credits: users.credits });
  if (updated.length === 0) return { kind: "none", code: "needs_credits" };
  return { kind: "credit" };
}

async function release(viewer: Viewer, ent: Entitlement): Promise<void> {
  if (ent.kind === "free") await db.delete(freeScans).where(eq(freeScans.id, ent.freeScanId));
  if (ent.kind === "credit" && viewer.userId) {
    await db.update(users).set({ credits: sql`${users.credits} + 1` }).where(eq(users.id, viewer.userId));
  }
}

async function upsertRepo(fullName: string, url: string, ownerId: string, branch: string, sha: string) {
  const [row] = await db
    .insert(repos)
    .values({ fullName, url, githubOwnerId: ownerId, defaultBranch: branch, lastCommitSha: sha, lastScannedAt: new Date() })
    .onConflictDoUpdate({
      target: repos.fullName,
      set: { url, githubOwnerId: ownerId, defaultBranch: branch, lastCommitSha: sha, lastScannedAt: new Date() },
    })
    .returning({ id: repos.id });
  return row.id;
}

async function saveScan(repoId: string, viewer: Viewer, stored: StoredScan, fromCache: boolean): Promise<string> {
  return db.transaction(async (tx) => {
    const [scan] = await tx
      .insert(scans)
      .values({
        repoId,
        userId: viewer.userId,
        visitorId: viewer.userId ? null : viewer.visitorId,
        commitSha: stored.report.repo.commitSha,
        reportJson: stored,
        score: stored.verdict.score.total,
        verdict: stored.verdict.verdict,
        confidence: stored.verdict.confidence,
        valueLow: stored.range.low,
        valueHigh: stored.range.high,
        fromCache,
      })
      .returning({ id: scans.id });
    if (stored.report.findings.length) {
      await tx.insert(findingsTable).values(
        stored.report.findings.map((f) => ({
          scanId: scan.id,
          findingKey: f.id,
          category: f.category,
          severity: f.severity,
          title: f.title,
          path: f.evidence.path,
          line: f.evidence.line,
          rule: f.evidence.rule,
          fix: f.fix,
          effort: f.effort,
        })),
      );
    }
    return scan.id;
  });
}

/**
 * Time allowed for listing and reading files, from the start of the request.
 * Leaves room for dependency lookups and saving inside the 60-second route limit.
 */
export const READ_BUDGET_MS = 35_000;

export async function* runScan(input: string, viewer: Viewer): AsyncGenerator<ScanEvent> {
  const startedAt = Date.now();
  const ref = parseRepoUrl(input);
  if (!ref) {
    yield { type: "error", code: "invalid_url", message: "Use a public repo URL like https://github.com/owner/repo." };
    return;
  }

  yield { type: "step", step: "fetching", message: "Fetching repo details" };
  let head;
  try {
    head = await fetchRepoHead(ref);
  } catch (e) {
    yield githubErrorEvent(e);
    return;
  }

  // FR-19: unchanged commit already scanned -> copy the stored report, free.
  const [cached] = await db
    .select({ reportJson: scans.reportJson, repoId: scans.repoId })
    .from(scans)
    .innerJoin(repos, eq(repos.id, scans.repoId))
    .where(and(eq(repos.fullName, ref.fullName), eq(scans.commitSha, head.meta.commitSha), eq(scans.fromCache, false)))
    .orderBy(desc(scans.createdAt))
    .limit(1);
  if (cached) {
    yield { type: "step", step: "saving", message: "This commit was scanned before. Loading the saved report" };
    const scanId = await saveScan(cached.repoId, viewer, cached.reportJson as StoredScan, true);
    yield { type: "done", scanId, cached: true };
    return;
  }

  const ent = await reserve(viewer);
  if (ent.kind === "none") {
    yield ent.code === "needs_account"
      ? { type: "error", code: "needs_account", message: "You've used your free scan. Create an account and buy a scan to continue." }
      : { type: "error", code: "needs_credits", message: "You have no scans left. Buy one for $10 to continue." };
    return;
  }

  try {
    yield { type: "step", step: "reading", message: "Listing files" };
    // Stream file counts while reading, so big repos show live progress (FR-03).
    const pending: ScanEvent[] = [];
    let wake: (() => void) | null = null;
    const fetching = fetchSnapshot(head, {
      deadline: startedAt + READ_BUDGET_MS,
      onProgress: (p) => {
        pending.push({
          type: "step",
          step: "reading",
          message: `Reading ${p.filesPlanned} of ${p.filesInTree} files`,
          filesRead: p.filesRead,
          filesInTree: p.filesPlanned,
        });
        wake?.();
      },
    });
    let snapshot: Awaited<typeof fetching> | null = null;
    let failure: unknown = null;
    void fetching.then(
      (s) => ((snapshot = s), wake?.()),
      (e) => ((failure = e ?? new Error("fetch failed")), wake?.()),
    );
    while (!snapshot && !failure) {
      if (pending.length === 0) await new Promise<void>((r) => (wake = r));
      wake = null;
      // Only the latest count matters; skip stale ones.
      if (pending.length) yield pending.splice(0).at(-1)!;
    }
    if (failure) throw failure;
    snapshot = snapshot!;
    yield {
      type: "step",
      step: "reading",
      message: `Read ${Object.keys(snapshot.files).length} of ${snapshot.tree.length} files`,
      filesRead: Object.keys(snapshot.files).length,
      filesInTree: snapshot.tree.length,
    };

    yield { type: "step", step: "dependencies", message: "Checking dependencies" };
    const parsed = parseManifests(snapshot.files);
    const intel = await gatherDependencyIntel(parsed.dependencies);

    yield { type: "step", step: "verdict", message: "Writing the verdict" };
    const report = buildReport(snapshot, parsed, intel);
    const verdict = decide(report);
    const range = valueRange(report, verdict);

    yield { type: "step", step: "saving", message: "Saving the report" };
    const repoId = await upsertRepo(ref.fullName, report.repo.url, head.meta.ownerId, head.meta.defaultBranch, head.meta.commitSha);
    const scanId = await saveScan(repoId, viewer, { report, verdict, range }, false);
    if (ent.kind === "credit" && viewer.userId) {
      await db.insert(creditEvents).values({ userId: viewer.userId, delta: -1, reason: `scan:${scanId}` });
    }
    yield { type: "done", scanId, cached: false };
  } catch (e) {
    await release(viewer, ent);
    if (e instanceof GitHubError) {
      yield githubErrorEvent(e);
    } else {
      console.error("[scan] failed:", e instanceof Error ? e.message : e);
      yield { type: "error", code: "internal", message: "The scan failed. Nothing was charged. Try again." };
    }
  }
}

function githubErrorEvent(e: unknown): ScanEvent {
  if (e instanceof GitHubError) {
    return {
      type: "error",
      code: e.code === "empty" ? "empty" : e.code,
      message: e.code === "rate_limited" ? "GitHub's rate limit was reached. Nothing was charged." : e.message,
      retryAt: e.retryAt?.toISOString(),
    };
  }
  return { type: "error", code: "upstream", message: "GitHub could not be reached. Nothing was charged." };
}

// ---------------------------------------------------------------------------
// Access
// ---------------------------------------------------------------------------

/** Scans are private to whoever ran them. A signed-in user also claims their anonymous scans. */
export async function getScanForViewer(scanId: string, userId: string | null, visitorId: string | null) {
  if (!/^[0-9a-f-]{36}$/.test(scanId)) return null;
  const [row] = await db.select().from(scans).where(eq(scans.id, scanId));
  if (!row) return null;
  const ownsAsUser = userId && row.userId === userId;
  const ownsAsVisitor = visitorId && row.visitorId === visitorId && !row.userId;
  if (!ownsAsUser && !ownsAsVisitor) return null;
  if (ownsAsVisitor && userId) {
    await db.update(scans).set({ userId, visitorId: null }).where(and(eq(scans.id, scanId), isNull(scans.userId)));
    await db.update(freeScans).set({ userId }).where(and(eq(freeScans.visitorId, visitorId!), isNull(freeScans.userId)));
  }
  return { ...row, stored: row.reportJson as StoredScan };
}

/** Attach every anonymous scan from this browser to the signed-in account. */
export async function claimVisitorScans(userId: string, visitorId: string | null): Promise<void> {
  if (!visitorId) return;
  await db.update(scans).set({ userId, visitorId: null }).where(and(eq(scans.visitorId, visitorId), isNull(scans.userId)));
  await db.update(freeScans).set({ userId }).where(and(eq(freeScans.visitorId, visitorId), isNull(freeScans.userId)));
}

export async function freeScanAvailable(viewer: Omit<Viewer, "visitorId"> & { visitorId: string | null }): Promise<boolean> {
  if (!viewer.visitorId) {
    const conds = [eq(freeScans.ipHash, viewer.ipHash)];
    if (viewer.userId) conds.push(eq(freeScans.userId, viewer.userId));
    const [row] = await db.select({ id: freeScans.id }).from(freeScans).where(or(...conds)).limit(1);
    return !row;
  }
  return !(await hasUsedFreeScan(viewer as Viewer));
}
