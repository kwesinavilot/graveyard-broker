import { z } from "zod";
import { getCurrentUser } from "@/lib/auth/session";
import { listMessages, MAX_MESSAGE, postMessage } from "@/lib/messaging";
import { LIMITS, rateLimit } from "@/lib/rate-limit";

// GET  /api/threads/:id/messages?after=ISO  -> new messages (polling, FR-21.2)
// POST /api/threads/:id/messages { body }   -> send a message

function json(data: unknown, status = 200) {
  return Response.json(data, { status, headers: { "Cache-Control": "no-store" } });
}

export async function GET(request: Request, ctx: RouteContext<"/api/threads/[id]/messages">) {
  const user = await getCurrentUser();
  if (!user) return json({ error: "Sign in to read messages." }, 401);
  const { id } = await ctx.params;
  const afterRaw = new URL(request.url).searchParams.get("after");
  const after = afterRaw && !Number.isNaN(Date.parse(afterRaw)) ? new Date(afterRaw) : undefined;
  const rows = await listMessages(user.id, id, after);
  if (!rows) return json({ error: "Thread not found." }, 404);
  return json({
    messages: rows.map((m) => ({ id: m.id, mine: m.senderId === user.id, body: m.body, kind: m.kind, createdAt: m.createdAt, read: Boolean(m.readAt) })),
  });
}

const bodySchema = z.object({ body: z.string().trim().min(1, "Write a message.").max(MAX_MESSAGE, "That message is too long.") });

export async function POST(request: Request, ctx: RouteContext<"/api/threads/[id]/messages">) {
  const user = await getCurrentUser();
  if (!user) return json({ error: "Sign in to send messages." }, 401);
  const { id } = await ctx.params;
  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return json({ error: "Invalid request." }, 400);
  }
  const parsed = bodySchema.safeParse(payload);
  if (!parsed.success) return json({ error: parsed.error.issues[0].message }, 400);
  const rl = await rateLimit(`msg:${user.id}`, LIMITS.messagePerUser.limit, LIMITS.messagePerUser.window);
  if (!rl.ok) return json({ error: "You're sending messages too fast. Wait a few minutes." }, 429);
  const msg = await postMessage(user.id, id, parsed.data.body);
  if (!msg) return json({ error: "Thread not found or closed." }, 404);
  return json({ message: { id: msg.id, mine: true, body: msg.body, createdAt: msg.createdAt, read: false } }, 201);
}
