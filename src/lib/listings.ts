import "server-only";
import { randomBytes } from "node:crypto";
import { and, count, desc, eq, inArray, isNotNull, isNull, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { accounts, listingNotes, listings, messages, repos, scans, threads, users } from "@/db/schema";
import { isCategoryId } from "@/lib/categories";
import { isHandoverId, toggleHandover } from "@/lib/handover";
import { generateListingDraft } from "@/lib/llm/generate";
import { alertSavedSearches } from "@/lib/saved-searches";
import type { StoredScan } from "@/lib/scan-service";

// Listings (FR-11, FR-12, FR-16) and the kanban tracker (FR-14).
// Every function takes the acting user's id and checks ownership itself.

export const PIPELINE = ["drafted", "listed", "inquiry", "negotiating", "sold"] as const;
export type PipelineStatus = (typeof PIPELINE)[number];
export const PIPELINE_LABELS: Record<PipelineStatus, string> = {
  drafted: "Drafted",
  listed: "Listed",
  inquiry: "Inquiry",
  negotiating: "Negotiating",
  sold: "Sold",
};

export const MAX_GENERATIONS = 4; // 1 generation + 3 regenerations

function slugFor(name: string): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40) || "repo";
  return `${base}-${randomBytes(3).toString("hex")}`;
}

async function ownedListing(userId: string, listingId: string) {
  if (!/^[0-9a-f-]{36}$/.test(listingId)) return null;
  const [row] = await db
    .select()
    .from(listings)
    .where(and(eq(listings.id, listingId), eq(listings.ownerId, userId)));
  return row ?? null;
}

export async function getOwnedListing(userId: string, listingId: string) {
  const listing = await ownedListing(userId, listingId);
  if (!listing) return null;
  const [scan] = await db.select().from(scans).where(eq(scans.id, listing.scanId));
  return { listing, stored: scan.reportJson as StoredScan, scan };
}

export async function listingForScan(userId: string, scanId: string) {
  const [row] = await db
    .select()
    .from(listings)
    .where(and(eq(listings.scanId, scanId), eq(listings.ownerId, userId)));
  return row ?? null;
}

/** Create the listing for a scan the user owns, with its first draft. */
export async function createListingFromScan(userId: string, scanId: string) {
  const existing = await listingForScan(userId, scanId);
  if (existing) return { listing: existing, fallbackReason: null };
  const [scan] = await db.select().from(scans).where(and(eq(scans.id, scanId), eq(scans.userId, userId)));
  if (!scan) return null;
  const stored = scan.reportJson as StoredScan;
  const { draft, fallbackReason } = await generateListingDraft(stored.report, stored.verdict, stored.range);
  const [listing] = await db
    .insert(listings)
    .values({
      ownerId: userId,
      scanId,
      slug: slugFor(stored.report.repo.name),
      title: draft.title,
      summary: draft.summary,
      included: draft.included,
      stack: draft.stack,
      blockersNote: draft.blockersNote,
      category: isCategoryId(stored.report.suggestedCategory) ? stored.report.suggestedCategory : "other",
      priceLow: stored.range.low,
      priceHigh: stored.range.high,
      generations: 1,
      draftSource: draft.source,
      explanations: draft.explanations,
      verdictReason: draft.verdictReason,
    })
    .returning();
  return { listing, fallbackReason };
}

export async function regenerateDraft(userId: string, listingId: string) {
  const owned = await getOwnedListing(userId, listingId);
  if (!owned) return { error: "Listing not found." } as const;
  if (owned.listing.generations >= MAX_GENERATIONS) {
    return { error: "You have used all 3 regenerations for this scan." } as const;
  }
  const { report, verdict, range } = owned.stored;
  const { draft, fallbackReason } = await generateListingDraft(report, verdict, range);
  await db
    .update(listings)
    .set({
      title: draft.title,
      summary: draft.summary,
      included: draft.included,
      stack: draft.stack,
      blockersNote: draft.blockersNote,
      generations: sql`${listings.generations} + 1`,
      draftSource: draft.source,
      explanations: draft.explanations,
      verdictReason: draft.verdictReason,
    })
    .where(eq(listings.id, listingId));
  return { ok: true, fallbackReason } as const;
}

export const listingFieldsSchema = z
  .object({
    title: z.string().trim().min(3, "Title is too short.").max(90),
    summary: z.string().trim().min(10, "Summary is too short.").max(1500),
    included: z.string().trim().max(1500),
    stack: z.string().trim().max(300),
    blockersNote: z.string().trim().max(1500),
    category: z.string().refine(isCategoryId, "Choose a category."),
    priceLow: z.coerce.number().int().min(0).max(1_000_000),
    priceHigh: z.coerce.number().int().min(1).max(1_000_000),
  })
  .refine((v) => v.priceHigh > v.priceLow, { message: "The high price must be above the low price. Show a range, not a single number.", path: ["priceHigh"] });

export async function updateListing(userId: string, listingId: string, fields: z.infer<typeof listingFieldsSchema>) {
  const owned = await ownedListing(userId, listingId);
  if (!owned) return false;
  await db.update(listings).set(fields).where(eq(listings.id, listingId));
  return true;
}

export async function publishListing(userId: string, listingId: string) {
  const owned = await ownedListing(userId, listingId);
  if (!owned || owned.takenDownAt) return false;
  await db
    .update(listings)
    .set({
      ownershipConfirmedAt: new Date(),
      publishedAt: new Date(),
      // FR-14.3: publishing moves a Drafted card to Listed. Later columns stay put.
      status: owned.status === "drafted" ? "listed" : owned.status,
    })
    .where(eq(listings.id, listingId));
  alertSavedSearches(listingId);
  return true;
}

export async function unpublishListing(userId: string, listingId: string) {
  const owned = await ownedListing(userId, listingId);
  if (!owned) return false;
  await db.update(listings).set({ publishedAt: null, status: "drafted" }).where(eq(listings.id, listingId));
  return true;
}

export async function setListingStatus(userId: string, listingId: string, status: PipelineStatus) {
  const owned = await ownedListing(userId, listingId);
  if (!owned) return false;
  await db.update(listings).set({ status }).where(eq(listings.id, listingId));
  return true;
}

export async function addNote(userId: string, listingId: string, body: string) {
  const owned = await ownedListing(userId, listingId);
  if (!owned) return false;
  await db.insert(listingNotes).values({ listingId, body: body.slice(0, 2000) });
  return true;
}

export async function deleteNote(userId: string, noteId: string) {
  const [note] = await db
    .select({ id: listingNotes.id })
    .from(listingNotes)
    .innerJoin(listings, eq(listings.id, listingNotes.listingId))
    .where(and(eq(listingNotes.id, noteId), eq(listings.ownerId, userId)));
  if (!note) return false;
  await db.delete(listingNotes).where(eq(listingNotes.id, noteId));
  return true;
}

export async function listNotes(listingId: string) {
  return db.select().from(listingNotes).where(eq(listingNotes.listingId, listingId)).orderBy(desc(listingNotes.createdAt));
}

/** Tracker board: every listing the user owns, with thread and unread counts. */
export async function trackerCards(userId: string) {
  const rows = await db
    .select({
      id: listings.id,
      title: listings.title,
      slug: listings.slug,
      status: listings.status,
      priceLow: listings.priceLow,
      priceHigh: listings.priceHigh,
      publishedAt: listings.publishedAt,
      takenDownAt: listings.takenDownAt,
      verdict: scans.verdict,
      score: scans.score,
      repo: repos.fullName,
    })
    .from(listings)
    .innerJoin(scans, eq(scans.id, listings.scanId))
    .innerJoin(repos, eq(repos.id, scans.repoId))
    .where(eq(listings.ownerId, userId))
    .orderBy(desc(listings.updatedAt));
  if (rows.length === 0) return [];

  const ids = rows.map((r) => r.id);
  const threadCounts = await db
    .select({ listingId: threads.listingId, n: count() })
    .from(threads)
    .where(inArray(threads.listingId, ids))
    .groupBy(threads.listingId);
  const unread = await db
    .select({ listingId: threads.listingId, n: count() })
    .from(messages)
    .innerJoin(threads, eq(threads.id, messages.threadId))
    .where(and(inArray(threads.listingId, ids), isNull(messages.readAt), sql`${messages.senderId} <> ${userId}`))
    .groupBy(threads.listingId);
  const tc = new Map(threadCounts.map((t) => [t.listingId, Number(t.n)]));
  const uc = new Map(unread.map((u) => [u.listingId, Number(u.n)]));
  return rows.map((r) => ({ ...r, threads: tc.get(r.id) ?? 0, unread: uc.get(r.id) ?? 0 }));
}

/** Public listing page data. Never includes the owner's email. */
export async function getPublicListing(slug: string) {
  if (!/^[a-z0-9-]{3,60}$/.test(slug)) return null;
  const [row] = await db
    .select({ listing: listings, reportJson: scans.reportJson, ownerName: users.name, ownerId: users.id, githubOwnerId: repos.githubOwnerId })
    .from(listings)
    .innerJoin(scans, eq(scans.id, listings.scanId))
    .innerJoin(repos, eq(repos.id, scans.repoId))
    .innerJoin(users, eq(users.id, listings.ownerId))
    .where(and(eq(listings.slug, slug), isNotNull(listings.publishedAt), isNull(listings.takenDownAt)));
  if (!row) return null;
  const verified = row.githubOwnerId ? await isVerifiedGithubOwner(row.ownerId, row.githubOwnerId) : false;
  return { listing: row.listing, stored: row.reportJson as StoredScan, ownerName: row.ownerName, ownerId: row.ownerId, verifiedOwner: verified };
}

/** Basic ownership check: the seller signed in with the GitHub account that owns the repo. */
export async function isVerifiedGithubOwner(userId: string, githubOwnerId: string): Promise<boolean> {
  const [row] = await db
    .select({ id: accounts.id })
    .from(accounts)
    .where(and(eq(accounts.userId, userId), eq(accounts.providerId, "github"), eq(accounts.accountId, githubOwnerId)));
  return Boolean(row);
}

export async function toggleHandoverItem(userId: string, listingId: string, item: string): Promise<boolean> {
  const owned = await ownedListing(userId, listingId);
  if (!owned || !isHandoverId(item)) return false;
  await db.update(listings).set({ handover: toggleHandover(owned.handover, item) }).where(eq(listings.id, listingId));
  return true;
}
