"use server";

import { withNotice } from "@/lib/notice";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth/session";
import { saveSearch } from "@/lib/saved-searches";

export async function saveSearchAction(query: { q: string; category: string }): Promise<void> {
  const user = await requireUser("/marketplace");
  const res: { error?: string; duplicate?: boolean } = await saveSearch(user.id, query);
  const params = new URLSearchParams();
  if (query.q) params.set("q", query.q);
  if (query.category) params.set("category", query.category);
  const message = res.error ?? (res.duplicate ? "You already saved this search." : "Search saved. We'll email you when a matching project is listed.");
  redirect(withNotice(`/marketplace?${params.toString()}`, message, res.error ? "error" : "success"));
}
