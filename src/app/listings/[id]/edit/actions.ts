"use server";

import { withNotice } from "@/lib/notice";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireAgreements } from "@/lib/agreements/require";
import { requireUser } from "@/lib/auth/session";
import { listingFieldsSchema, publishListing, regenerateDraft, unpublishListing, updateListing } from "@/lib/listings";
import { LIMITS, rateLimit } from "@/lib/rate-limit";

export interface EditState {
  ok?: string;
  error?: string;
  fieldErrors?: Record<string, string>;
}

function fieldsFrom(form: FormData) {
  return listingFieldsSchema.safeParse({
    title: form.get("title"),
    summary: form.get("summary"),
    included: form.get("included"),
    stack: form.get("stack"),
    blockersNote: form.get("blockersNote"),
    category: form.get("category"),
    priceLow: form.get("priceLow"),
    priceHigh: form.get("priceHigh"),
  });
}

export async function saveListingAction(listingId: string, _prev: EditState, form: FormData): Promise<EditState> {
  const user = await requireUser(`/listings/${listingId}/edit`);
  const parsed = fieldsFrom(form);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) fieldErrors[String(issue.path[0])] = issue.message;
    return { error: "Some fields need attention.", fieldErrors };
  }
  if (!(await updateListing(user.id, listingId, parsed.data))) return { error: "Listing not found." };
  revalidatePath(`/listings/${listingId}/edit`);
  return { ok: "Saved." };
}

export async function regenerateAction(listingId: string): Promise<void> {
  const user = await requireUser(`/listings/${listingId}/edit`);
  const rl = await rateLimit(`regen:${user.id}`, LIMITS.regeneratePerUser.limit, LIMITS.regeneratePerUser.window);
  if (!rl.ok) redirect(withNotice(`/listings/${listingId}/edit`, "Too many regenerations. Try again later.", "error"));
  const result: { error?: string; fallbackReason?: string | null } = await regenerateDraft(user.id, listingId);
  const notice = result.error ?? result.fallbackReason ?? "New draft generated.";
  redirect(withNotice(`/listings/${listingId}/edit`, notice, result.error ? "error" : "success"));
}

export async function publishAction(listingId: string, form: FormData): Promise<void> {
  const user = await requireUser(`/listings/${listingId}/edit`);
  // FR-16: every box in the ownership notice must be confirmed.
  const confirmed = ["own", "employer", "license", "advice"].every((k) => form.get(k) === "on");
  if (!confirmed) {
    redirect(withNotice(`/listings/${listingId}/edit`, "Confirm every point in the ownership notice to publish.", "error"));
  }
  const agreementError = await requireAgreements(user.id, ["seller-agreement", "mutual-nda", "terms-of-use"], form);
  if (agreementError) redirect(withNotice(`/listings/${listingId}/edit`, agreementError, "error"));
  const ok = await publishListing(user.id, listingId);
  redirect(withNotice(`/listings/${listingId}/edit`, ok ? "Published. Your listing page is live." : "This listing can't be published.", ok ? "success" : "error"));
}

export async function unpublishAction(listingId: string): Promise<void> {
  const user = await requireUser(`/listings/${listingId}/edit`);
  await unpublishListing(user.id, listingId);
  redirect(withNotice(`/listings/${listingId}/edit`, "Unpublished. The listing page is no longer public."));
}
