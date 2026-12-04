import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import type { EmailMessage } from "./email";

// Plain, honest emails. Every user-supplied value is HTML-escaped; links are
// built only from APP_URL and ids we generated.

export function appUrl(path = ""): string {
  const base = (process.env.BETTER_AUTH_URL ?? "http://localhost:3000").replace(/\/$/, "");
  return `${base}${path}`;
}

function esc(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

function excerpt(s: string, n = 280): string {
  const t = s.replace(/\s+/g, " ").trim();
  return t.length > n ? `${t.slice(0, n - 1)}…` : t;
}

// ---------------------------------------------------------------------------
// Unsubscribe links (notification emails only)
// ---------------------------------------------------------------------------

function unsubSecret(): string {
  const s = process.env.BETTER_AUTH_SECRET;
  if (!s) throw new Error("BETTER_AUTH_SECRET is not set.");
  return s;
}

export function unsubscribeToken(userId: string): string {
  return createHmac("sha256", unsubSecret()).update(`unsubscribe:${userId}`).digest("base64url");
}

export function verifyUnsubscribeToken(userId: string, token: string): boolean {
  const expected = Buffer.from(unsubscribeToken(userId));
  const given = Buffer.from(token);
  return expected.length === given.length && timingSafeEqual(expected, given);
}

export function unsubscribeUrl(userId: string): string {
  return appUrl(`/unsubscribe?u=${encodeURIComponent(userId)}&t=${unsubscribeToken(userId)}`);
}

// ---------------------------------------------------------------------------
// Layout
// ---------------------------------------------------------------------------

interface Block {
  heading: string;
  paragraphs: string[];
  /** Quoted user text, shown as plain text. */
  quote?: string;
  action?: { label: string; url: string };
  footer: string;
  unsubscribe?: string;
}

function render(to: string, subject: string, b: Block): EmailMessage {
  const text = [
    b.heading,
    "",
    ...b.paragraphs.flatMap((p) => [p, ""]),
    ...(b.quote ? [`"${b.quote}"`, ""] : []),
    ...(b.action ? [`${b.action.label}: ${b.action.url}`, ""] : []),
    "—",
    b.footer,
    ...(b.unsubscribe ? [`Stop these emails: ${b.unsubscribe}`] : []),
  ].join("\n");

  const html = `<!doctype html><html><body style="margin:0;background:#0b0d12;padding:24px;font-family:Inter,Arial,sans-serif;color:#eceef2">
<table role="presentation" width="100%" style="max-width:560px;margin:0 auto;background:#12151c;border-radius:12px;padding:28px">
<tr><td>
<p style="margin:0 0 16px;font-size:14px;color:#9ba3b4">🪦 Graveyard Broker</p>
<h1 style="margin:0 0 16px;font-size:20px;font-family:Georgia,serif;color:#eceef2">${esc(b.heading)}</h1>
${b.paragraphs.map((p) => `<p style="margin:0 0 12px;font-size:15px;line-height:1.5">${esc(p)}</p>`).join("\n")}
${b.quote ? `<blockquote style="margin:16px 0;padding:12px 16px;border-left:3px solid #ff8a3d;background:#0b0d12;font-size:14px;white-space:pre-wrap">${esc(b.quote)}</blockquote>` : ""}
${b.action ? `<p style="margin:24px 0"><a href="${esc(b.action.url)}" style="background:#ff8a3d;color:#0b0d12;padding:10px 18px;border-radius:6px;text-decoration:none;font-weight:600">${esc(b.action.label)}</a></p><p style="margin:0 0 12px;font-size:12px;color:#9ba3b4">Or open: ${esc(b.action.url)}</p>` : ""}
<p style="margin:24px 0 0;font-size:12px;color:#9ba3b4">${esc(b.footer)}${b.unsubscribe ? ` <a href="${esc(b.unsubscribe)}" style="color:#9ba3b4">Stop these emails</a>.` : ""}</p>
</td></tr></table></body></html>`;

  return {
    to,
    subject,
    text,
    html,
    headers: b.unsubscribe
      ? { "List-Unsubscribe": `<${b.unsubscribe.replace("/unsubscribe?", "/api/email/unsubscribe?")}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" }
      : undefined,
  };
}

// ---------------------------------------------------------------------------
// Account emails (always sent; no unsubscribe)
// ---------------------------------------------------------------------------

export function verifyEmailMessage(to: string, url: string): EmailMessage {
  return render(to, "Confirm your Graveyard Broker email", {
    heading: "Confirm your email address",
    paragraphs: ["Open the link below to confirm this address and finish creating your account. The link expires in one hour."],
    action: { label: "Confirm email", url },
    footer: "If you didn't create an account, ignore this email.",
  });
}

export function resetPasswordMessage(to: string, url: string): EmailMessage {
  return render(to, "Reset your Graveyard Broker password", {
    heading: "Reset your password",
    paragraphs: ["Someone asked to reset the password for this account. Open the link below to choose a new one. It expires in one hour and works once."],
    action: { label: "Choose a new password", url },
    footer: "If you didn't ask for this, ignore this email. Your password stays the same.",
  });
}

// ---------------------------------------------------------------------------
// Notification emails (respect the user's preference, include unsubscribe)
// ---------------------------------------------------------------------------

export function newInquiryMessage(p: { to: string; userId: string; buyerName: string; listingTitle: string; body: string; offer: string | null; threadId: string }): EmailMessage {
  return render(p.to, `New inquiry about ${p.listingTitle}`, {
    heading: `${p.buyerName} is interested in ${p.listingTitle}`,
    paragraphs: [p.offer ? `Their offer range: ${p.offer}.` : "They didn't give an offer range.", "Reply in Graveyard Broker. Your email address isn't shared with buyers."],
    quote: excerpt(p.body),
    action: { label: "Read and reply", url: appUrl(`/messages/${p.threadId}`) },
    footer: "You're getting this because someone messaged you about your listing.",
    unsubscribe: unsubscribeUrl(p.userId),
  });
}

export function newMessageMessage(p: { to: string; userId: string; senderName: string; listingTitle: string; body: string; threadId: string }): EmailMessage {
  return render(p.to, `New message from ${p.senderName} about ${p.listingTitle}`, {
    heading: `${p.senderName} sent you a message`,
    paragraphs: [`About ${p.listingTitle}. You won't get another email for this conversation for 15 minutes, or until you read it.`],
    quote: excerpt(p.body),
    action: { label: "Open the conversation", url: appUrl(`/messages/${p.threadId}`) },
    footer: "You're getting this because you have a conversation on Graveyard Broker.",
    unsubscribe: unsubscribeUrl(p.userId),
  });
}

export function newReportMessage(p: { to: string; userId: string; targetType: string; reason: string; details: string }): EmailMessage {
  return render(p.to, `New ${p.targetType} report: ${p.reason}`, {
    heading: `A ${p.targetType} was reported`,
    paragraphs: [`Reason: ${p.reason}.`],
    quote: excerpt(p.details, 500),
    action: { label: "Review in admin", url: appUrl("/admin") },
    footer: "You're getting this because you're an admin.",
    unsubscribe: unsubscribeUrl(p.userId),
  });
}

export function accessRequestedMessage(p: { to: string; userId: string; buyerName: string; listingTitle: string; note: string; listingId: string }): EmailMessage {
  return render(p.to, `${p.buyerName} asked to see ${p.listingTitle}`, {
    heading: `${p.buyerName} wants to see the full details of ${p.listingTitle}`,
    paragraphs: ["They accepted the Mutual NDA and the Buyer Agreement. Approve to let them see the full condition report and message you."],
    quote: p.note ? excerpt(p.note) : undefined,
    action: { label: "Review the request", url: appUrl(`/tracker/${p.listingId}`) },
    footer: "You're getting this because someone asked to see your listing.",
    unsubscribe: unsubscribeUrl(p.userId),
  });
}

export function accessDecidedMessage(p: { to: string; userId: string; listingTitle: string; approved: boolean; slug: string }): EmailMessage {
  return render(p.to, p.approved ? `You can now see ${p.listingTitle}` : `Your request for ${p.listingTitle} was declined`, {
    heading: p.approved ? "Request approved" : "Request declined",
    paragraphs: [
      p.approved
        ? `The seller approved your request. You can now read the full condition report for ${p.listingTitle} and message the seller.`
        : `The seller declined your request to see ${p.listingTitle}. Other listings are on the marketplace.`,
    ],
    action: p.approved ? { label: "Open the listing", url: appUrl(`/l/${p.slug}`) } : { label: "Browse the marketplace", url: appUrl("/marketplace") },
    footer: "You're getting this because you asked to see a listing.",
    unsubscribe: unsubscribeUrl(p.userId),
  });
}

export function savedSearchAlertMessage(p: { to: string; userId: string; listingTitle: string; category: string; searches: string[]; slug: string }): EmailMessage {
  return render(p.to, `New listing: ${p.listingTitle}`, {
    heading: `${p.listingTitle} was just listed`,
    paragraphs: [`Category: ${p.category}.`, `It matches your saved ${p.searches.length === 1 ? "search" : "searches"}: ${p.searches.join("; ")}.`],
    action: { label: "See the listing", url: appUrl(`/l/${p.slug}`) },
    footer: "You're getting this because you saved a marketplace search. Manage saved searches on your account page.",
    unsubscribe: unsubscribeUrl(p.userId),
  });
}
