"use server";

import { eq } from "drizzle-orm";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { users } from "@/db/schema";
import { requireUser } from "@/lib/auth/session";
import { setEmailNotifications } from "@/lib/notifications";
import { deleteSavedSearch } from "@/lib/saved-searches";

// NFR-08 delete-my-data. Deleting the user cascades to sessions, accounts,
// scans, listings, threads, messages, notes and credit events.
export async function deleteAccountAction(form: FormData): Promise<void> {
  const user = await requireUser("/account");
  const typed = String(form.get("confirmEmail") ?? "").trim().toLowerCase();
  if (typed !== user.email.toLowerCase()) redirect("/account?notice=confirm");
  await db.delete(users).where(eq(users.id, user.id));
  const jar = await cookies();
  for (const c of jar.getAll()) {
    if (c.name.includes("better-auth") || c.name === "gb_vid") jar.delete(c.name);
  }
  redirect("/?deleted=1");
}

export async function setNotificationsAction(enabled: boolean): Promise<void> {
  const user = await requireUser("/account");
  await setEmailNotifications(user.id, enabled);
  redirect(`/account?notice=${enabled ? "notify-on" : "notify-off"}`);
}

export async function deleteSavedSearchAction(id: string): Promise<void> {
  const user = await requireUser("/account");
  await deleteSavedSearch(user.id, id);
  redirect("/account?notice=search-deleted");
}
