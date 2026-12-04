import "server-only";
import { and, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { listings, offers, threads, users } from "@/db/schema";

// Seller earnings summary (v0.14.0). Payments don't go through Graveyard
// Broker yet, so this reports offers the seller accepted, not money received.

export interface AcceptedDeal {
  listingId: string;
  title: string;
  buyerName: string;
  amount: number;
  acceptedAt: Date | null;
  sold: boolean;
}

export async function acceptedDeals(sellerId: string): Promise<AcceptedDeal[]> {
  const rows = await db
    .select({
      listingId: listings.id,
      title: listings.title,
      status: listings.status,
      buyerName: users.name,
      amount: offers.amount,
      acceptedAt: offers.respondedAt,
      fromId: offers.fromId,
    })
    .from(offers)
    .innerJoin(threads, eq(threads.id, offers.threadId))
    .innerJoin(listings, eq(listings.id, threads.listingId))
    .innerJoin(users, eq(users.id, threads.buyerId))
    .where(and(eq(listings.ownerId, sellerId), eq(offers.status, "accepted")))
    .orderBy(desc(offers.respondedAt));
  return rows.map((r) => ({ listingId: r.listingId, title: r.title, buyerName: r.buyerName, amount: r.amount, acceptedAt: r.acceptedAt, sold: r.status === "sold" }));
}

export function summarise(deals: AcceptedDeal[]) {
  const sold = deals.filter((d) => d.sold);
  return {
    acceptedCount: deals.length,
    acceptedTotal: deals.reduce((n, d) => n + d.amount, 0),
    soldCount: sold.length,
    soldTotal: sold.reduce((n, d) => n + d.amount, 0),
  };
}
