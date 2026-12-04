"use server";

import { withNotice } from "@/lib/notice";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/db";
import { listings, reports } from "@/db/schema";
import { requireAdmin } from "@/lib/auth/session";
import { testModel } from "@/lib/llm/generate";
import { isProviderId } from "@/lib/llm/provider-ids";
import { createModel } from "@/lib/llm/providers";
import { deleteProviderKey, getProviderKey, saveProviderKey, setActiveModel } from "@/lib/llm/settings";

function back(notice: string, tone: "success" | "error" = "success"): never {
  redirect(withNotice("/admin", notice, tone));
}

const keySchema = z.string().trim().min(8, "That key looks too short.").max(500);
const modelIdSchema = z.string().trim().regex(/^[A-Za-z0-9._:/-]{1,120}$/, "Model ids contain only letters, digits and . _ : / -");

export async function saveKeyAction(form: FormData): Promise<void> {
  await requireAdmin();
  const provider = form.get("provider");
  const parsed = keySchema.safeParse(form.get("apiKey"));
  if (!isProviderId(provider)) back("Unknown provider.", "error");
  if (!parsed.success) back(parsed.error.issues[0].message, "error");
  await saveProviderKey(provider, parsed.data);
  revalidatePath("/admin");
  back("Key saved. It is stored encrypted and can't be shown again.");
}

export async function deleteKeyAction(provider: string): Promise<void> {
  await requireAdmin();
  if (!isProviderId(provider)) back("Unknown provider.", "error");
  await deleteProviderKey(provider);
  revalidatePath("/admin");
  back("Key deleted.");
}

export async function setModelAction(form: FormData): Promise<void> {
  await requireAdmin();
  const provider = form.get("provider");
  if (form.get("intent") === "clear") {
    await setActiveModel(null);
    back("Listing model cleared. Drafts will use the template.");
  }
  const modelId = modelIdSchema.safeParse(form.get("modelId"));
  if (!isProviderId(provider)) back("Choose a provider.", "error");
  if (!modelId.success) back(modelId.error.issues[0].message, "error");
  const key = await getProviderKey(provider);
  if (!key) back("Save an API key for that provider first.", "error");

  if (form.get("intent") === "test") {
    const result = await testModel(createModel(provider, key, modelId.data));
    back(result.ok ? `Test passed. ${result.message}` : result.message, result.ok ? "success" : "error");
  }
  await setActiveModel({ provider, modelId: modelId.data });
  revalidatePath("/admin");
  back(`Listing drafts now use ${provider}/${modelId.data}.`);
}

export async function resolveReportAction(reportId: string, takeDown: boolean): Promise<void> {
  await requireAdmin();
  const [report] = await db.select().from(reports).where(eq(reports.id, reportId));
  if (!report) back("Report not found.", "error");
  if (takeDown && report.targetType === "listing") {
    await db.update(listings).set({ takenDownAt: new Date(), publishedAt: null }).where(eq(listings.id, report.targetId));
  }
  await db.update(reports).set({ status: "resolved" }).where(eq(reports.id, reportId));
  revalidatePath("/admin");
  back(takeDown ? "Listing taken down and report resolved." : "Report resolved.");
}
