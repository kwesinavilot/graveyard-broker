import { getCurrentUser } from "@/lib/auth/session";
import { LIMITS, rateLimit } from "@/lib/rate-limit";
import { clientIpHash, ensureVisitorId } from "@/lib/request";
import { runScan, type ScanEvent } from "@/lib/scan-service";

// POST /api/scan  { url }  ->  NDJSON stream of ScanEvent (FR-03 live progress).
export const maxDuration = 60;

export async function POST(request: Request): Promise<Response> {
  let url = "";
  try {
    const body = (await request.json()) as { url?: unknown };
    url = typeof body.url === "string" ? body.url : "";
  } catch {
    // handled as invalid_url below
  }

  const [user, visitorId, ipHash] = await Promise.all([getCurrentUser(), ensureVisitorId(), clientIpHash()]);

  const [ipLimit, visitorLimit] = await Promise.all([
    rateLimit(`scan:ip:${ipHash}`, LIMITS.scanPerIp.limit, LIMITS.scanPerIp.window),
    rateLimit(`scan:v:${visitorId}`, LIMITS.scanPerVisitor.limit, LIMITS.scanPerVisitor.window),
  ]);
  const encoder = new TextEncoder();
  const line = (e: ScanEvent) => encoder.encode(`${JSON.stringify(e)}\n`);

  if (!ipLimit.ok || !visitorLimit.ok) {
    const retryAt = (ipLimit.ok ? visitorLimit : ipLimit).resetAt.toISOString();
    return new Response(
      line({ type: "error", code: "rate_limited", message: "Too many scans from this connection. Try again later.", retryAt }),
      { status: 429, headers: { "Content-Type": "application/x-ndjson" } },
    );
  }

  const viewer = { userId: user?.id ?? null, visitorId, ipHash };
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      try {
        for await (const event of runScan(url, viewer)) controller.enqueue(line(event));
      } catch (e) {
        console.error("[api/scan] stream failed:", e instanceof Error ? e.message : e);
        controller.enqueue(line({ type: "error", code: "internal", message: "The scan failed. Nothing was charged." }));
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: { "Content-Type": "application/x-ndjson", "Cache-Control": "no-store", "X-Accel-Buffering": "no" },
  });
}
