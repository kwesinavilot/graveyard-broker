import "server-only";
import { sql } from "drizzle-orm";
import { db } from "@/db";

// Fixed-window counter in Postgres, so limits hold across serverless instances
// (NFR-06). One upsert per check.

export interface RateLimitResult {
  ok: boolean;
  remaining: number;
  resetAt: Date;
}

export async function rateLimit(key: string, limit: number, windowSeconds: number): Promise<RateLimitResult> {
  const rows = await db.execute<{ count: number; window_start: Date }>(sql`
    insert into rate_limits (key, window_start, count)
    values (${key}, now(), 1)
    on conflict (key) do update set
      count = case when rate_limits.window_start < now() - make_interval(secs => ${windowSeconds})
                   then 1 else rate_limits.count + 1 end,
      window_start = case when rate_limits.window_start < now() - make_interval(secs => ${windowSeconds})
                          then now() else rate_limits.window_start end
    returning count, window_start`);
  const row = rows[0];
  const count = Number(row.count);
  const resetAt = new Date(new Date(row.window_start).getTime() + windowSeconds * 1000);
  return { ok: count <= limit, remaining: Math.max(0, limit - count), resetAt };
}

export const LIMITS = {
  scanPerIp: { limit: 15, window: 3600 },
  scanPerVisitor: { limit: 10, window: 3600 },
  inquiryPerUser: { limit: 5, window: 3600 },
  inquiryPerIp: { limit: 10, window: 3600 },
  messagePerUser: { limit: 40, window: 600 },
  reportPerIp: { limit: 5, window: 3600 },
  regeneratePerUser: { limit: 10, window: 3600 },
} as const;
