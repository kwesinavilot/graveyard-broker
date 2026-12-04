import "server-only";
import { and, desc, eq, ne } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { listings, offers } from "@/db/schema";
import { money, shortDate } from "@/lib/format";
import { postMessage, threadForParticipant } from "@/lib/messaging";

// Structured offers inside a thread (v0.5.0, adopted from Acquire.com).
// Either side can make an offer; the other side accepts or declines; the
// sender can withdraw. A new offer from the same person replaces their
// pending one. Each change also posts an "event" message into the thread so
// both sides see it in the conversation and get the usual email.

export const OFFER_DAYS = [3, 7, 14, 30] as const;

export const offerSchema = z.object({
  amount: z.coerce.number().int("Use a whole dollar amount.").min(1, "Enter an amount.").max(1_000_000, "That's above the $1,000,000 limit."),
  terms: z.string().trim().max(1000, "Keep terms under 1,000 characters.").default(""),
  days: z.coerce.number().refine((d) => (OFFER_DAYS as readonly number[]).includes(d), "Choose an expiry."),
});

export type OfferStatus = "pending" | "accepted" | "declined" | "withdrawn" | "expired";

export function effectiveStatus(o: { status: string; expiresAt: Date }, now = new Date()): OfferStatus {
  if (o.status === "pending" && o.expiresAt.getTime() <= now.getTime()) return "expired";
  return o.status as OfferStatus;
}

export function offerSummary(o: { amount: number; terms: string; expiresAt: Date }): string {
  const terms = o.terms ? ` Terms: ${o.terms.replace(/\s+/g, " ").slice(0, 300)}` : "";
  return `Offered ${money(o.amount)}. Open until ${shortDate(o.expiresAt)}.${terms}`;
}

export async function makeOffer(userId: string, threadId: string, input: z.infer<typeof offerSchema>) {
  const row = await threadForParticipant(userId, threadId);
  if (!row || row.listing.takenDownAt) return { error: "This conversation is closed." } as const;
  if (row.listing.status === "sold") return { error: "This project is marked as sold." } as const;
  const expiresAt = new Date(Date.now() + input.days * 86_400_000);
  const offer = await db.transaction(async (tx) => {
    await tx
      .update(offers)
      .set({ status: "withdrawn", respondedAt: new Date() })
      .where(and(eq(offers.threadId, threadId), eq(offers.fromId, userId), eq(offers.status, "pending")));
    const [o] = await tx.insert(offers).values({ threadId, fromId: userId, amount: input.amount, terms: input.terms, expiresAt }).returning();
    return o;
  });
  await postMessage(userId, threadId, offerSummary(offer), "event");
  return { offer } as const;
}

async function loadOffer(userId: string, offerId: string) {
  if (!/^[0-9a-f-]{36}$/.test(offerId)) return null;
  const [offer] = await db.select().from(offers).where(eq(offers.id, offerId));
  if (!offer) return null;
  const row = await threadForParticipant(userId, offer.threadId);
  return row ? { offer, ...row } : null;
}

export async function respondToOffer(userId: string, offerId: string, accept: boolean) {
  const found = await loadOffer(userId, offerId);
  if (!found) return { error: "Offer not found." } as const;
  const { offer, listing } = found;
  if (offer.fromId === userId) return { error: "You can't answer your own offer." } as const;
  if (effectiveStatus(offer) !== "pending") return { error: "This offer is no longer open." } as const;

  const updated = await db
    .update(offers)
    .set({ status: accept ? "accepted" : "declined", respondedAt: new Date() })
    .where(and(eq(offers.id, offerId), eq(offers.status, "pending")))
    .returning({ id: offers.id });
  if (updated.length === 0) return { error: "This offer is no longer open." } as const;

  if (accept) {
    // Accepting moves the card to Negotiating; the owner marks it Sold when the deal closes.
    await db.update(listings).set({ status: "negotiating" }).where(and(eq(listings.id, listing.id), ne(listings.status, "sold")));
  }
  await postMessage(
    userId,
    offer.threadId,
    accept
      ? `Accepted the ${money(offer.amount)} offer. Next: agree how payment and the handover will happen. Graveyard Broker doesn't handle payment.`
      : `Declined the ${money(offer.amount)} offer.`,
    "event",
  );
  return { ok: true } as const;
}

export async function withdrawOffer(userId: string, offerId: string) {
  const found = await loadOffer(userId, offerId);
  if (!found || found.offer.fromId !== userId) return { error: "Offer not found." } as const;
  if (effectiveStatus(found.offer) !== "pending") return { error: "This offer is no longer open." } as const;
  await db.update(offers).set({ status: "withdrawn", respondedAt: new Date() }).where(and(eq(offers.id, offerId), eq(offers.status, "pending")));
  await postMessage(userId, found.offer.threadId, `Withdrew the ${money(found.offer.amount)} offer.`, "event");
  return { ok: true } as const;
}

export async function listOffers(userId: string, threadId: string) {
  const row = await threadForParticipant(userId, threadId);
  if (!row) return [];
  const rows = await db.select().from(offers).where(eq(offers.threadId, threadId)).orderBy(desc(offers.createdAt)).limit(50);
  return rows.map((o) => ({ ...o, status: effectiveStatus(o), mine: o.fromId === userId }));
}
