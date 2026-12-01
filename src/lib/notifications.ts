import "server-only";
import { and, eq, isNull, lt, or, sql } from "drizzle-orm";
import { after } from "next/server";
import { db } from "@/db";
import { listings, threads, users } from "@/db/schema";
import { sendEmail, type EmailMessage } from "./email";
import { newInquiryMessage, newMessageMessage, newReportMessage } from "./email-templates";

// Notification emails. They are sent after the response with next/server
// `after`, so a slow or failing provider never delays or breaks the action.

export const NOTIFY_THROTTLE_MINUTES = 15;

/** Run after the response when inside a request; otherwise (tests, scripts) run now. */
export function deliverLater(task: () => Promise<unknown>): void {
  const safe = () => task().catch((e) => console.error("[notify] failed:", e instanceof Error ? e.message : e));
  try {
    after(safe);
  } catch {
    void safe();
  }
}

async function recipient(userId: string) {
  const [u] = await db
    .select({ id: users.id, email: users.email, name: users.name, emailNotifications: users.emailNotifications })
    .from(users)
    .where(eq(users.id, userId));
  return u ?? null;
}

/**
 * Claim the right to email one side of a thread: succeeds at most once per
 * throttle window, atomically, so bursts of messages send one email.
 */
async function claimThreadNotification(threadId: string, side: "owner" | "buyer"): Promise<boolean> {
  const col = side === "owner" ? threads.ownerNotifiedAt : threads.buyerNotifiedAt;
  const window = sql`now() - make_interval(mins => ${NOTIFY_THROTTLE_MINUTES})`;
  const rows = await db
    .update(threads)
    .set(side === "owner" ? { ownerNotifiedAt: sql`now()` } : { buyerNotifiedAt: sql`now()` })
    .where(and(eq(threads.id, threadId), or(isNull(col), lt(col, window))))
    .returning({ id: threads.id });
  return rows.length > 0;
}

/** Called when a side reads the thread, so their next new message emails right away. */
export async function resetThreadNotification(threadId: string, side: "owner" | "buyer"): Promise<void> {
  await db
    .update(threads)
    .set(side === "owner" ? { ownerNotifiedAt: null } : { buyerNotifiedAt: null })
    .where(eq(threads.id, threadId));
}

export interface ThreadEvent {
  threadId: string;
  senderId: string;
  body: string;
  /** True for the first message of a new inquiry. */
  inquiry: boolean;
  offer?: string | null;
}

/** Work out who should hear about a new message and build the email, or null. */
export async function buildThreadNotification(e: ThreadEvent): Promise<EmailMessage | null> {
  const [row] = await db
    .select({ buyerId: threads.buyerId, ownerId: listings.ownerId, title: listings.title })
    .from(threads)
    .innerJoin(listings, eq(listings.id, threads.listingId))
    .where(eq(threads.id, e.threadId));
  if (!row) return null;
  const side = e.senderId === row.buyerId ? "owner" : "buyer";
  const [to, from] = await Promise.all([
    recipient(side === "owner" ? row.ownerId : row.buyerId),
    recipient(e.senderId),
  ]);
  if (!to || !from || !to.emailNotifications) return null;
  if (!(await claimThreadNotification(e.threadId, side))) return null;

  return e.inquiry && side === "owner"
    ? newInquiryMessage({ to: to.email, userId: to.id, buyerName: from.name, listingTitle: row.title, body: e.body, offer: e.offer ?? null, threadId: e.threadId })
    : newMessageMessage({ to: to.email, userId: to.id, senderName: from.name, listingTitle: row.title, body: e.body, threadId: e.threadId });
}

export function notifyThread(e: ThreadEvent): void {
  deliverLater(async () => {
    const msg = await buildThreadNotification(e);
    if (msg) await sendEmail(msg);
  });
}

export function notifyAdminsOfReport(p: { targetType: string; reason: string; details: string }): void {
  deliverLater(async () => {
    const admins = await db
      .select({ id: users.id, email: users.email })
      .from(users)
      .where(and(eq(users.role, "admin"), eq(users.emailNotifications, true)));
    await Promise.all(admins.map((a) => sendEmail(newReportMessage({ to: a.email, userId: a.id, ...p }))));
  });
}

export async function setEmailNotifications(userId: string, enabled: boolean): Promise<void> {
  await db.update(users).set({ emailNotifications: enabled }).where(eq(users.id, userId));
}
