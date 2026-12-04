import "server-only";
import { and, count, desc, eq, isNull } from "drizzle-orm";
import { db } from "@/db";
import { listings, savedSearches, scans, users } from "@/db/schema";
import { categoryLabel } from "@/lib/categories";
import { sendEmail } from "@/lib/email";
import { savedSearchAlertMessage } from "@/lib/email-templates";
import { parseMarketQuery, type MarketQuery } from "@/lib/marketplace";
import { deliverLater } from "@/lib/notifications";
import { describeSearch, matchesSearch } from "./saved-search-match";

// Saved marketplace searches with email alerts (v0.7.0, adopted from Acquire.com).

export const MAX_SAVED_SEARCHES = 10;

export async function saveSearch(userId: string, raw: MarketQuery) {
  const { q, category, verdict } = parseMarketQuery(raw, true);
  const [{ n }] = await db.select({ n: count() }).from(savedSearches).where(eq(savedSearches.userId, userId));
  if (Number(n) >= MAX_SAVED_SEARCHES) return { error: `You can save up to ${MAX_SAVED_SEARCHES} searches. Delete one first.` } as const;
  const existing = (await listSavedSearches(userId)).find((s) => s.q === q && s.category === category && s.verdict === verdict);
  if (existing) return { ok: true, duplicate: true } as const;
  await db.insert(savedSearches).values({ userId, q, category, verdict });
  return { ok: true, duplicate: false } as const;
}

export async function listSavedSearches(userId: string) {
  const rows = await db.select().from(savedSearches).where(eq(savedSearches.userId, userId)).orderBy(desc(savedSearches.createdAt));
  return rows.map((r) => ({ ...r, label: describeSearch(r, categoryLabel) }));
}

export async function deleteSavedSearch(userId: string, id: string): Promise<void> {
  if (!/^[0-9a-f-]{36}$/.test(id)) return;
  await db.delete(savedSearches).where(and(eq(savedSearches.id, id), eq(savedSearches.userId, userId)));
}

/** After a listing is published for the first time, email users whose searches match. */
export function alertSavedSearches(listingId: string): void {
  deliverLater(async () => {
    // Claim the alert once per listing, atomically.
    const claimed = await db
      .update(listings)
      .set({ alertsSentAt: new Date() })
      .where(and(eq(listings.id, listingId), isNull(listings.alertsSentAt)))
      .returning({ id: listings.id, title: listings.title, stack: listings.stack, category: listings.category, slug: listings.slug, ownerId: listings.ownerId, scanId: listings.scanId });
    const l = claimed[0];
    if (!l) return;
    const [scan] = await db.select({ verdict: scans.verdict }).from(scans).where(eq(scans.id, l.scanId));
    const facts = { title: l.title, stack: l.stack, category: l.category, verdict: scan?.verdict ?? "" };

    const rows = await db
      .select({ search: savedSearches, email: users.email, on: users.emailNotifications })
      .from(savedSearches)
      .innerJoin(users, eq(users.id, savedSearches.userId));
    // One email per person, even if several of their searches match.
    const byUser = new Map<string, { email: string; labels: string[] }>();
    for (const r of rows) {
      if (!r.on || r.search.userId === l.ownerId || !matchesSearch(r.search, facts)) continue;
      const entry = byUser.get(r.search.userId) ?? { email: r.email, labels: [] };
      entry.labels.push(describeSearch(r.search, categoryLabel));
      byUser.set(r.search.userId, entry);
    }
    await Promise.all(
      [...byUser].map(([userId, u]) =>
        sendEmail(savedSearchAlertMessage({ to: u.email, userId, listingTitle: l.title, category: categoryLabel(l.category), searches: u.labels, slug: l.slug })),
      ),
    );
  });
}
