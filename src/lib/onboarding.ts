import "server-only";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { cleanCategories, type CategoryId } from "@/lib/categories";

// "What do you want to do?" onboarding (v0.5.0).

export type Intent = "sell" | "buy" | "both";
export const INTENTS: Intent[] = ["sell", "buy", "both"];

export async function getOnboarding(userId: string) {
  const [row] = await db
    .select({ intent: users.intent, interests: users.interests, onboardedAt: users.onboardedAt })
    .from(users)
    .where(eq(users.id, userId));
  return row ?? null;
}

export async function setIntent(userId: string, intent: Intent): Promise<void> {
  await db.update(users).set({ intent }).where(eq(users.id, userId));
}

export async function setInterests(userId: string, interests: unknown[]): Promise<CategoryId[]> {
  const clean = cleanCategories(interests);
  await db.update(users).set({ interests: clean, onboardedAt: new Date() }).where(eq(users.id, userId));
  return clean;
}

/** Where to go once onboarding is done. */
export function afterOnboarding(intent: Intent | null, interests: CategoryId[], next: string): string {
  if (next !== "/") return next;
  if (intent === "buy") return interests.length === 1 ? `/marketplace?category=${interests[0]}` : "/marketplace";
  return "/?welcome=seller";
}
