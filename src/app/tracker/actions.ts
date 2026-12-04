"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { decideAccess, setAutoApprove } from "@/lib/access";
import { requireUser } from "@/lib/auth/session";
import { addNote, deleteNote, PIPELINE, setListingStatus, toggleHandoverItem, type PipelineStatus } from "@/lib/listings";

export async function moveCardAction(listingId: string, status: string): Promise<{ ok: boolean }> {
  const user = await requireUser("/tracker");
  if (!(PIPELINE as readonly string[]).includes(status)) return { ok: false };
  const ok = await setListingStatus(user.id, listingId, status as PipelineStatus);
  revalidatePath("/tracker");
  revalidatePath(`/tracker/${listingId}`);
  return { ok };
}

export async function moveCardFormAction(listingId: string, form: FormData): Promise<void> {
  await moveCardAction(listingId, String(form.get("status") ?? ""));
}

const noteSchema = z.string().trim().min(1).max(2000);

export async function addNoteAction(listingId: string, form: FormData): Promise<void> {
  const user = await requireUser(`/tracker/${listingId}`);
  const parsed = noteSchema.safeParse(form.get("body"));
  if (!parsed.success) return;
  await addNote(user.id, listingId, parsed.data);
  revalidatePath(`/tracker/${listingId}`);
}

export async function deleteNoteAction(listingId: string, noteId: string): Promise<void> {
  const user = await requireUser(`/tracker/${listingId}`);
  await deleteNote(user.id, noteId);
  revalidatePath(`/tracker/${listingId}`);
}

export async function decideAccessAction(listingId: string, requestId: string, approve: boolean): Promise<void> {
  const user = await requireUser(`/tracker/${listingId}`);
  await decideAccess(user.id, requestId, approve);
  revalidatePath(`/tracker/${listingId}`);
}

export async function setAutoApproveAction(listingId: string, on: boolean): Promise<void> {
  const user = await requireUser(`/tracker/${listingId}`);
  await setAutoApprove(user.id, listingId, on);
  revalidatePath(`/tracker/${listingId}`);
}

export async function toggleHandoverAction(listingId: string, item: string): Promise<void> {
  const user = await requireUser(`/tracker/${listingId}`);
  await toggleHandoverItem(user.id, listingId, item);
  revalidatePath(`/tracker/${listingId}`);
}
