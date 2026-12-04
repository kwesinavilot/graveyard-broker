import "server-only";
import { and, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { accessRequests, listings, threads, users } from "@/db/schema";
import { currentVersion } from "@/lib/agreements";
import { sendEmail } from "@/lib/email";
import { accessDecidedMessage, accessRequestedMessage } from "@/lib/email-templates";
import { deliverLater } from "@/lib/notifications";

// NDA-gated access to a listing's full condition report and messaging (v0.6.0).

export type AccessState = "owner" | "approved" | "pending" | "declined" | "none";

export async function accessState(userId: string, listing: { id: string; ownerId: string }): Promise<AccessState> {
  if (listing.ownerId === userId) return "owner";
  const [req] = await db
    .select({ status: accessRequests.status })
    .from(accessRequests)
    .where(and(eq(accessRequests.listingId, listing.id), eq(accessRequests.buyerId, userId)));
  if (req) return req.status;
  // Buyers who started a conversation before 0.6.0 keep access.
  const [t] = await db.select({ id: threads.id }).from(threads).where(and(eq(threads.listingId, listing.id), eq(threads.buyerId, userId)));
  return t ? "approved" : "none";
}

export async function requestAccess(buyerId: string, listingId: string, note: string) {
  const [listing] = await db.select().from(listings).where(eq(listings.id, listingId));
  if (!listing || !listing.publishedAt || listing.takenDownAt) return { error: "This listing is not available." } as const;
  if (listing.ownerId === buyerId) return { error: "This is your listing." } as const;
  const status = listing.autoApprove ? "approved" : "pending";
  const [row] = await db
    .insert(accessRequests)
    .values({ listingId, buyerId, status, note: note.slice(0, 1000), ndaVersion: currentVersion("mutual-nda").version, decidedAt: listing.autoApprove ? new Date() : null })
    .onConflictDoNothing()
    .returning();
  if (!row) return { status: (await accessState(buyerId, listing)) as AccessState } as const;

  if (status === "pending") {
    deliverLater(async () => {
      const [[owner], [buyer]] = await Promise.all([
        db.select({ id: users.id, email: users.email, on: users.emailNotifications }).from(users).where(eq(users.id, listing.ownerId)),
        db.select({ name: users.name }).from(users).where(eq(users.id, buyerId)),
      ]);
      if (owner?.on) await sendEmail(accessRequestedMessage({ to: owner.email, userId: owner.id, buyerName: buyer?.name ?? "A buyer", listingTitle: listing.title, note, listingId }));
    });
  }
  return { status } as const;
}

export async function decideAccess(ownerId: string, requestId: string, approve: boolean) {
  if (!/^[0-9a-f-]{36}$/.test(requestId)) return { error: "Request not found." } as const;
  const [row] = await db
    .select({ req: accessRequests, listing: listings })
    .from(accessRequests)
    .innerJoin(listings, eq(listings.id, accessRequests.listingId))
    .where(and(eq(accessRequests.id, requestId), eq(listings.ownerId, ownerId)));
  if (!row) return { error: "Request not found." } as const;
  if (row.req.status !== "pending") return { error: "This request was already answered." } as const;
  await db.update(accessRequests).set({ status: approve ? "approved" : "declined", decidedAt: new Date() }).where(eq(accessRequests.id, requestId));
  deliverLater(async () => {
    const [b] = await db.select({ id: users.id, email: users.email, on: users.emailNotifications }).from(users).where(eq(users.id, row.req.buyerId));
    if (b?.on) await sendEmail(accessDecidedMessage({ to: b.email, userId: b.id, listingTitle: row.listing.title, approved: approve, slug: row.listing.slug }));
  });
  return { ok: true } as const;
}

export async function accessRequestsForListing(ownerId: string, listingId: string) {
  return db
    .select({ id: accessRequests.id, status: accessRequests.status, note: accessRequests.note, createdAt: accessRequests.createdAt, buyerName: users.name })
    .from(accessRequests)
    .innerJoin(listings, eq(listings.id, accessRequests.listingId))
    .innerJoin(users, eq(users.id, accessRequests.buyerId))
    .where(and(eq(accessRequests.listingId, listingId), eq(listings.ownerId, ownerId)))
    .orderBy(desc(accessRequests.createdAt));
}

export async function setAutoApprove(ownerId: string, listingId: string, on: boolean): Promise<boolean> {
  const rows = await db.update(listings).set({ autoApprove: on }).where(and(eq(listings.id, listingId), eq(listings.ownerId, ownerId))).returning({ id: listings.id });
  return rows.length > 0;
}
