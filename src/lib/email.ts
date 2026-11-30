import "server-only";

// Email sending interface. No provider is chosen yet, so this is a stub.
// Email verification is wired to it but switched off (AUTH_REQUIRE_EMAIL_VERIFICATION).
// To go live: plug a transactional provider into sendEmail and set the flag to true.

export interface EmailMessage {
  to: string;
  subject: string;
  text: string;
}

export async function sendEmail(message: EmailMessage): Promise<void> {
  if (process.env.NODE_ENV !== "production") {
    // Development only: print the email so links can be tested locally.
    console.info(`[email:dev] to=${message.to} subject="${message.subject}"\n${message.text}`);
    return;
  }
  throw new Error("No email provider is configured. Set one up in src/lib/email.ts.");
}
