"use server";

import { redirect } from "next/navigation";
import { requireAgreements } from "@/lib/agreements/require";
import { requireUser } from "@/lib/auth/session";
import { afterOnboarding, getOnboarding, INTENTS, setIntent, setInterests, type Intent } from "@/lib/onboarding";
import { safeNext } from "@/lib/safe-next";

export async function chooseIntentAction(next: string, form: FormData): Promise<void> {
  const user = await requireUser("/welcome");
  const intent = form.get("intent");
  if (!INTENTS.includes(intent as Intent)) redirect(`/welcome?next=${encodeURIComponent(safeNext(next))}&error=choose`);
  const agreementError = await requireAgreements(user.id, ["terms-of-use"], form);
  if (agreementError) redirect(`/welcome?next=${encodeURIComponent(safeNext(next))}&error=terms`);
  await setIntent(user.id, intent as Intent);
  redirect(`/welcome/categories?next=${encodeURIComponent(safeNext(next))}`);
}

export async function chooseCategoriesAction(next: string, form: FormData): Promise<void> {
  const user = await requireUser("/welcome");
  const interests = await setInterests(user.id, form.getAll("category"));
  const ob = await getOnboarding(user.id);
  redirect(afterOnboarding(ob?.intent ?? null, interests, safeNext(next)));
}
