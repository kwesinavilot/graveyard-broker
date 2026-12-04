import "server-only";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { db } from "@/db";
import * as schema from "@/db/schema";
import { sendEmail } from "@/lib/email";
import { resetPasswordMessage, verifyEmailMessage } from "@/lib/email-templates";
import { deliverLater } from "@/lib/notifications";
import { computeTrustedOrigins, enabledSocialProviders, requireEmailVerification } from "./config";

const github = enabledSocialProviders.includes("github");
const google = enabledSocialProviders.includes("google");

export const auth = betterAuth({
  // BETTER_AUTH_SECRET and BETTER_AUTH_URL are read from the environment.
  trustedOrigins: computeTrustedOrigins(),
  database: drizzleAdapter(db, { provider: "pg", schema, usePlural: true }),
  advanced: {
    database: { generateId: "uuid" },
  },
  user: {
    additionalFields: {
      // input: false means a client can never set these on sign-up or update.
      credits: { type: "number", required: false, defaultValue: 0, input: false },
      role: { type: "string", required: false, defaultValue: "user", input: false },
      emailNotifications: { type: "boolean", required: false, defaultValue: true, input: false },
    },
  },
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 10,
    requireEmailVerification,
    // Sent after the response: the endpoint answers the same way, at the same
    // speed, whether or not the email belongs to an account.
    sendResetPassword: async ({ user, url }) => {
      deliverLater(() => sendEmail(resetPasswordMessage(user.email, url)));
    },
    resetPasswordTokenExpiresIn: 60 * 60,
    revokeSessionsOnPasswordReset: true,
  },
  // Built but off by default. Flip AUTH_REQUIRE_EMAIL_VERIFICATION once an
  // email provider is configured in src/lib/email.ts.
  emailVerification: {
    sendOnSignUp: requireEmailVerification,
    // An unverified user who tries to sign in gets a fresh link.
    sendOnSignIn: requireEmailVerification,
    autoSignInAfterVerification: true,
    expiresIn: 60 * 60,
    sendVerificationEmail: async ({ user, url }) => {
      deliverLater(() => sendEmail(verifyEmailMessage(user.email, url)));
    },
  },
  // Sign-in only: these providers ask for name and email, never repo access.
  socialProviders: {
    ...(github && {
      github: {
        clientId: process.env.GITHUB_CLIENT_ID!,
        clientSecret: process.env.GITHUB_CLIENT_SECRET!,
      },
    }),
    ...(google && {
      google: {
        clientId: process.env.GOOGLE_CLIENT_ID!,
        clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
      },
    }),
  },
  rateLimit: { enabled: true },
  // Must be last so cookies set in server actions reach the browser.
  plugins: [nextCookies()],
});

export type Session = typeof auth.$Infer.Session;
