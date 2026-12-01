"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/db";
import { reports } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth/session";
import { notifyAdminsOfReport } from "@/lib/notifications";
import { LIMITS, rateLimit } from "@/lib/rate-limit";
import { clientIpHash } from "@/lib/request";

const schema = z.object({
  targetType: z.enum(["listing", "thread"]),
  targetId: z.string().uuid(),
  reason: z.enum(["stolen-code", "leaked-proprietary-code", "misleading", "spam-or-scam", "harassment", "other"]),
  details: z.string().trim().min(10, "Add a few words of detail.").max(3000),
  email: z.string().trim().email().max(200).optional().or(z.literal("")),
});

export async function submitReportAction(form: FormData): Promise<void> {
  const parsed = schema.safeParse({
    targetType: form.get("targetType"),
    targetId: form.get("targetId"),
    reason: form.get("reason"),
    details: form.get("details"),
    email: form.get("email") ?? "",
  });
  const qs = `${form.get("targetType") === "thread" ? "thread" : "listing"}=${encodeURIComponent(String(form.get("targetId") ?? ""))}`;
  if (!parsed.success) redirect(`/report-content?${qs}&error=${encodeURIComponent(parsed.error.issues[0].message)}`);
  if (String(form.get("website") ?? "") !== "") redirect("/report-content?sent=1");

  const rl = await rateLimit(`report:${await clientIpHash()}`, LIMITS.reportPerIp.limit, LIMITS.reportPerIp.window);
  if (!rl.ok) redirect(`/report-content?${qs}&error=${encodeURIComponent("Too many reports from this connection. Try again later.")}`);

  const user = await getCurrentUser();
  await db.insert(reports).values({
    targetType: parsed.data.targetType,
    targetId: parsed.data.targetId,
    reporterId: user?.id ?? null,
    reporterEmail: user ? null : parsed.data.email || null,
    reason: parsed.data.reason,
    details: parsed.data.details,
  });
  notifyAdminsOfReport({ targetType: parsed.data.targetType, reason: parsed.data.reason, details: parsed.data.details });
  redirect("/report-content?sent=1");
}
