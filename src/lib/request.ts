import "server-only";
import { randomUUID } from "node:crypto";
import { cookies, headers } from "next/headers";
import { hashIdentifier } from "@/lib/crypto";

// Anonymous visitor id (for the one free scan) and client IP helpers.

export const VISITOR_COOKIE = "gb_vid";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export async function readVisitorId(): Promise<string | null> {
  const v = (await cookies()).get(VISITOR_COOKIE)?.value;
  return v && UUID.test(v) ? v : null;
}

/** Only callable from route handlers and server actions (cookies can be set there). */
export async function ensureVisitorId(): Promise<string> {
  const existing = await readVisitorId();
  if (existing) return existing;
  const id = randomUUID();
  (await cookies()).set(VISITOR_COOKIE, id, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  });
  return id;
}

/** Client IP as seen by the platform. On Vercel, x-forwarded-for is set by the edge. */
export async function clientIp(): Promise<string> {
  const h = await headers();
  const fwd = h.get("x-vercel-forwarded-for") ?? h.get("x-forwarded-for") ?? h.get("x-real-ip") ?? "";
  return fwd.split(",")[0].trim() || "unknown";
}

export async function clientIpHash(): Promise<string> {
  return hashIdentifier(`ip:${await clientIp()}`);
}
