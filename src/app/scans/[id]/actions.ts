"use server";

import { and, eq, isNull } from "drizzle-orm";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { findings, scans } from "@/db/schema";
import { requireUser } from "@/lib/auth/session";
import { createListingFromScan } from "@/lib/listings";

export async function createListingAction(scanId: string): Promise<void> {
  const user = await requireUser(`/scans/${scanId}`);
  const result = await createListingFromScan(user.id, scanId);
  if (!result) redirect(`/scans/${scanId}?error=listing`);
  const q = result.fallbackReason ? `?notice=${encodeURIComponent(result.fallbackReason)}` : "";
  redirect(`/listings/${result.listing.id}/edit${q}`);
}

/** Tick a fix off (or back on) in a scan the user owns. */
export async function toggleFixAction(scanId: string, findingKey: string): Promise<void> {
  const user = await requireUser(`/scans/${scanId}`);
  const [scan] = await db.select({ id: scans.id }).from(scans).where(and(eq(scans.id, scanId), eq(scans.userId, user.id)));
  if (!scan) return;
  const [row] = await db
    .select({ id: findings.id, resolvedAt: findings.resolvedAt })
    .from(findings)
    .where(and(eq(findings.scanId, scanId), eq(findings.findingKey, findingKey)));
  if (!row) return;
  await db
    .update(findings)
    .set({ resolvedAt: row.resolvedAt ? null : new Date() })
    .where(row.resolvedAt ? eq(findings.id, row.id) : and(eq(findings.id, row.id), isNull(findings.resolvedAt)));
  revalidatePath(`/scans/${scanId}`);
}
