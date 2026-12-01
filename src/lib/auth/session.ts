import "server-only";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { auth } from "./index";

// Data access layer for the signed-in user. Call these close to the data,
// in every page, server action and route handler that needs them.
// Reading the session is request-time, so callers in pages must sit
// behind a <Suspense> boundary (cacheComponents is on).

export interface CurrentUser {
  id: string;
  name: string;
  email: string;
  role: "user" | "admin";
  credits: number;
  emailNotifications: boolean;
}

export async function getCurrentUser(): Promise<CurrentUser | null> {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return null;
  const u = session.user;
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    role: u.role === "admin" ? "admin" : "user",
    credits: typeof u.credits === "number" ? u.credits : 0,
    emailNotifications: u.emailNotifications !== false,
  };
}

export async function requireUser(returnTo = "/"): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect(`/sign-in?next=${encodeURIComponent(returnTo)}`);
  return user;
}

export async function requireAdmin(): Promise<CurrentUser> {
  const user = await requireUser();
  // 404 rather than 403, so the admin area's existence is not revealed.
  if (user.role !== "admin") notFound();
  return user;
}
