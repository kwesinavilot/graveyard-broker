"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { requireUser } from "@/lib/auth/session";
import { MAX_MESSAGE, startInquiry } from "@/lib/messaging";
import { LIMITS, rateLimit } from "@/lib/rate-limit";
import { clientIpHash } from "@/lib/request";

export interface InquiryState {
  error?: string;
}

const inquirySchema = z.object({
  message: z.string().trim().min(10, "Write at least a sentence.").max(MAX_MESSAGE),
  offer: z.string().trim().max(80).optional(),
});

export async function sendInquiryAction(listingId: string, slug: string, _prev: InquiryState, form: FormData): Promise<InquiryState> {
  // FR-13.2: buyers sign in before sending an inquiry.
  const user = await requireUser(`/l/${slug}`);

  // Honeypot: real people never fill this hidden field.
  if (String(form.get("website") ?? "") !== "") return { error: "Your message could not be sent." };

  const parsed = inquirySchema.safeParse({ message: form.get("message"), offer: form.get("offer") || undefined });
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const ipHash = await clientIpHash();
  const [byUser, byIp] = await Promise.all([
    rateLimit(`inq:u:${user.id}`, LIMITS.inquiryPerUser.limit, LIMITS.inquiryPerUser.window),
    rateLimit(`inq:ip:${ipHash}`, LIMITS.inquiryPerIp.limit, LIMITS.inquiryPerIp.window),
  ]);
  if (!byUser.ok || !byIp.ok) return { error: "You've sent a lot of inquiries recently. Try again in an hour." };

  const result = await startInquiry(user.id, listingId, parsed.data.message, parsed.data.offer ?? null);
  if (!result.ok) return { error: result.error };
  redirect(`/messages/${result.threadId}?sent=1`);
}
