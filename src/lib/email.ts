import "server-only";

// Transactional email through Resend's HTTP API (https://resend.com/docs/api-reference/emails/send-email).
// Configure RESEND_API_KEY and EMAIL_FROM. Without a key, development prints
// emails to the console and production skips them (logging the subject only,
// never the body, because bodies can contain sign-in links).

export interface EmailMessage {
  to: string;
  subject: string;
  text: string;
  html?: string;
  headers?: Record<string, string>;
}

export function emailConfigured(): boolean {
  return Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM);
}

const TIMEOUT_MS = 10_000;

/** Returns true when the provider accepted the email. Never throws. */
export async function sendEmail(message: EmailMessage): Promise<boolean> {
  // No header injection: one line, capped.
  const subject = message.subject.replace(/[\r\n]+/g, " ").slice(0, 150);
  const to = message.to.trim();
  if (!/^[^\s@<>]+@[^\s@<>]+$/.test(to)) {
    console.error("[email] invalid recipient, not sent");
    return false;
  }

  if (!emailConfigured()) {
    if (process.env.NODE_ENV !== "production") {
      console.info(`[email:dev] to=${to} subject="${subject}"\n${message.text}`);
    } else {
      console.warn(`[email] not sent, no provider configured: "${subject}"`);
    }
    return false;
  }

  const base = process.env.RESEND_BASE_URL ?? "https://api.resend.com";
  try {
    const res = await fetch(`${base}/emails`, {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: process.env.EMAIL_FROM,
        to: [to],
        subject,
        text: message.text,
        html: message.html,
        headers: message.headers,
      }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
      cache: "no-store",
    });
    if (!res.ok) {
      console.error(`[email] provider rejected "${subject}" (HTTP ${res.status})`);
      return false;
    }
    return true;
  } catch (e) {
    console.error(`[email] send failed for "${subject}":`, e instanceof Error ? e.name : "unknown");
    return false;
  }
}
