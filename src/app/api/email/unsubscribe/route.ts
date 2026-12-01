import { verifyUnsubscribeToken } from "@/lib/email-templates";
import { setEmailNotifications } from "@/lib/notifications";

// RFC 8058 one-click unsubscribe: mail clients POST here from the
// List-Unsubscribe header. People clicking the link use /unsubscribe instead,
// which asks before changing anything (link scanners only send GET).
export async function POST(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const userId = url.searchParams.get("u") ?? "";
  const token = url.searchParams.get("t") ?? "";
  if (!/^[0-9a-f-]{36}$/.test(userId) || !verifyUnsubscribeToken(userId, token)) {
    return new Response("Invalid link", { status: 400 });
  }
  await setEmailNotifications(userId, false);
  return new Response("Unsubscribed", { status: 200 });
}
