import "server-only";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { aiProviderKeys, appSettings } from "@/db/schema";
import { decryptSecret, encryptSecret } from "@/lib/crypto";
import { isProviderId, type ProviderId } from "./provider-ids";

// Admin model settings storage (FR-23). Keys are encrypted at rest and only
// decrypted on the server at call time. Nothing here returns a key to callers
// except getProviderKey, which is used only to construct the model.

const ACTIVE_MODEL = "listing_model";

export interface ActiveModel {
  provider: ProviderId;
  modelId: string;
}

export async function listProviderKeys(): Promise<{ provider: ProviderId; last4: string; updatedAt: Date }[]> {
  const rows = await db
    .select({ provider: aiProviderKeys.provider, last4: aiProviderKeys.last4, updatedAt: aiProviderKeys.updatedAt })
    .from(aiProviderKeys);
  return rows;
}

export async function saveProviderKey(provider: ProviderId, apiKey: string): Promise<void> {
  const sealed = encryptSecret(apiKey);
  const last4 = apiKey.slice(-4);
  await db
    .insert(aiProviderKeys)
    .values({ provider, encryptedKey: sealed, last4 })
    .onConflictDoUpdate({ target: aiProviderKeys.provider, set: { encryptedKey: sealed, last4, updatedAt: new Date() } });
}

export async function deleteProviderKey(provider: ProviderId): Promise<void> {
  await db.delete(aiProviderKeys).where(eq(aiProviderKeys.provider, provider));
}

export async function getProviderKey(provider: ProviderId): Promise<string | null> {
  const [row] = await db.select().from(aiProviderKeys).where(eq(aiProviderKeys.provider, provider));
  return row ? decryptSecret(row.encryptedKey) : null;
}

export async function getActiveModel(): Promise<ActiveModel | null> {
  const [row] = await db.select().from(appSettings).where(eq(appSettings.key, ACTIVE_MODEL));
  const v = row?.value as Partial<ActiveModel> | undefined;
  if (!v || !isProviderId(v.provider) || typeof v.modelId !== "string" || !v.modelId) return null;
  return { provider: v.provider, modelId: v.modelId };
}

export async function setActiveModel(model: ActiveModel | null): Promise<void> {
  if (!model) {
    await db.delete(appSettings).where(eq(appSettings.key, ACTIVE_MODEL));
    return;
  }
  await db
    .insert(appSettings)
    .values({ key: ACTIVE_MODEL, value: model })
    .onConflictDoUpdate({ target: appSettings.key, set: { value: model, updatedAt: new Date() } });
}
