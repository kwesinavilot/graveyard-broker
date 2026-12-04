"use server";

import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth/session";
import { makeOffer, offerSchema, respondToOffer, withdrawOffer } from "@/lib/offers";
import { LIMITS, rateLimit } from "@/lib/rate-limit";

function back(threadId: string, notice: string): never {
  redirect(`/messages/${threadId}?notice=${encodeURIComponent(notice)}`);
}

export async function makeOfferAction(threadId: string, form: FormData): Promise<void> {
  const user = await requireUser(`/messages/${threadId}`);
  const parsed = offerSchema.safeParse({ amount: form.get("amount"), terms: form.get("terms") ?? "", days: form.get("days") });
  if (!parsed.success) back(threadId, parsed.error.issues[0].message);
  const rl = await rateLimit(`offer:${user.id}`, LIMITS.messagePerUser.limit, LIMITS.messagePerUser.window);
  if (!rl.ok) back(threadId, "You're making offers too fast. Wait a few minutes.");
  const res: { error?: string } = await makeOffer(user.id, threadId, parsed.data);
  back(threadId, res.error ?? "Offer sent.");
}

export async function respondOfferAction(threadId: string, offerId: string, accept: boolean): Promise<void> {
  const user = await requireUser(`/messages/${threadId}`);
  const res: { error?: string } = await respondToOffer(user.id, offerId, accept);
  back(threadId, res.error ?? (accept ? "Offer accepted. The tracker card moved to Negotiating." : "Offer declined."));
}

export async function withdrawOfferAction(threadId: string, offerId: string): Promise<void> {
  const user = await requireUser(`/messages/${threadId}`);
  const res: { error?: string } = await withdrawOffer(user.id, offerId);
  back(threadId, res.error ?? "Offer withdrawn.");
}
