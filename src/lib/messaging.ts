import "server-only";
import { and, asc, desc, eq, gt, isNull, ne, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { listings, messages, offers, threads, users } from "@/db/schema";
import { accessState } from "./access";
import { notifyThread, resetThreadNotification } from "./notifications";

// In-app messaging (FR-13, FR-21). Only the thread's buyer and the listing's
// owner can read or post. Text is stored as typed and rendered as plain text.

export const MAX_MESSAGE = 4000;

export type InquiryResult =
  | { ok: true; threadId: string }
  | { ok: false; error: string };

export async function startInquiry(buyerId: string, listingId: string, body: string, offer: string | null): Promise<InquiryResult> {
  const [listing] = await db.select().from(listings).where(eq(listings.id, listingId));
  if (!listing || !listing.publishedAt || listing.takenDownAt) return { ok: false, error: "This listing is not available." };
  if (listing.ownerId === buyerId) return { ok: false, error: "You can't send an inquiry to your own listing." };
  // v0.6.0: messaging needs approved access (NDA accepted, seller approved).
  if ((await accessState(buyerId, listing)) !== "approved") return { ok: false, error: "Request access to this listing first." };

  const threadId = await db.transaction(async (tx) => {
    const [thread] = await tx
      .insert(threads)
      .values({ listingId, buyerId, offer })
      .onConflictDoUpdate({
        target: [threads.listingId, threads.buyerId],
        set: { lastMessageAt: new Date(), ...(offer ? { offer } : {}) },
      })
      .returning({ id: threads.id });
    await tx.insert(messages).values({ threadId: thread.id, senderId: buyerId, body });
    // FR-14.3: the first inquiry moves a Listed card to Inquiry. Later columns stay put.
    if (listing.status === "listed") {
      await tx.update(listings).set({ status: "inquiry" }).where(and(eq(listings.id, listingId), eq(listings.status, "listed")));
    }
    return thread.id;
  });
  notifyThread({ threadId, senderId: buyerId, body, inquiry: true, offer });
  return { ok: true, threadId };
}

export async function threadForParticipant(userId: string, threadId: string) {
  if (!/^[0-9a-f-]{36}$/.test(threadId)) return null;
  const [row] = await db
    .select({ thread: threads, listing: listings })
    .from(threads)
    .innerJoin(listings, eq(listings.id, threads.listingId))
    .where(and(eq(threads.id, threadId), or(eq(threads.buyerId, userId), eq(listings.ownerId, userId))));
  return row ?? null;
}

export async function getThread(userId: string, threadId: string) {
  const row = await threadForParticipant(userId, threadId);
  if (!row) return null;
  const isOwner = row.listing.ownerId === userId;
  const otherId = isOwner ? row.thread.buyerId : row.listing.ownerId;
  const [other] = await db.select({ name: users.name }).from(users).where(eq(users.id, otherId));
  return { thread: row.thread, listing: row.listing, isOwner, otherName: other?.name ?? "Unknown" };
}

export async function listMessages(userId: string, threadId: string, after?: Date) {
  const row = await threadForParticipant(userId, threadId);
  if (!row) return null;
  const rows = await db
    .select({ id: messages.id, senderId: messages.senderId, body: messages.body, kind: messages.kind, createdAt: messages.createdAt, readAt: messages.readAt })
    .from(messages)
    .where(after ? and(eq(messages.threadId, threadId), gt(messages.createdAt, after)) : eq(messages.threadId, threadId))
    .orderBy(asc(messages.createdAt))
    .limit(500);
  // Reading a thread marks the other side's messages as read.
  const marked = await db
    .update(messages)
    .set({ readAt: new Date() })
    .where(and(eq(messages.threadId, threadId), ne(messages.senderId, userId), isNull(messages.readAt)))
    .returning({ id: messages.id });
  // Caught up: the next new message may email this side straight away.
  if (marked.length > 0) await resetThreadNotification(threadId, row.listing.ownerId === userId ? "owner" : "buyer");
  return rows;
}

export async function postMessage(userId: string, threadId: string, body: string, kind: "text" | "event" = "text") {
  const row = await threadForParticipant(userId, threadId);
  if (!row) return null;
  if (row.listing.takenDownAt) return null;
  const [msg] = await db.insert(messages).values({ threadId, senderId: userId, body, kind }).returning();
  await db.update(threads).set({ lastMessageAt: new Date() }).where(eq(threads.id, threadId));
  notifyThread({ threadId, senderId: userId, body, inquiry: false });
  return msg;
}

/** Threads where the user is the buyer or the listing owner, newest first. */
export async function listThreads(userId: string) {
  const rows = await db
    .select({
      id: threads.id,
      offer: threads.offer,
      lastMessageAt: threads.lastMessageAt,
      listingId: listings.id,
      listingTitle: listings.title,
      listingSlug: listings.slug,
      ownerId: listings.ownerId,
      buyerId: threads.buyerId,
      buyerName: users.name,
      unread: sql<number>`(select count(*)::int from ${messages} m where m.thread_id = ${threads.id} and m.read_at is null and m.sender_id <> ${userId})`,
      openOffer: sql<number | null>`(select o.amount from ${offers} o where o.thread_id = ${threads.id} and o.status = 'pending' and o.expires_at > now() order by o.created_at desc limit 1)`,
      acceptedOffer: sql<number | null>`(select o.amount from ${offers} o where o.thread_id = ${threads.id} and o.status = 'accepted' order by o.responded_at desc limit 1)`,
    })
    .from(threads)
    .innerJoin(listings, eq(listings.id, threads.listingId))
    .innerJoin(users, eq(users.id, threads.buyerId))
    .where(or(eq(threads.buyerId, userId), eq(listings.ownerId, userId)))
    .orderBy(desc(threads.lastMessageAt));
  return rows.map((r) => ({ ...r, role: r.ownerId === userId ? ("seller" as const) : ("buyer" as const) }));
}

export async function threadsForListing(ownerId: string, listingId: string) {
  return (await listThreads(ownerId)).filter((t) => t.listingId === listingId && t.role === "seller");
}

export async function unreadCountFor(userId: string): Promise<number> {
  const [row] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(messages)
    .innerJoin(threads, eq(threads.id, messages.threadId))
    .innerJoin(listings, eq(listings.id, threads.listingId))
    .where(
      and(
        isNull(messages.readAt),
        ne(messages.senderId, userId),
        or(eq(threads.buyerId, userId), eq(listings.ownerId, userId)),
      ),
    );
  return Number(row?.n ?? 0);
}
