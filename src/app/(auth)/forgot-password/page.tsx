import type { Metadata } from "next";
import Link from "next/link";
import { ForgotPasswordForm } from "../password-forms";

export const metadata: Metadata = { title: "Forgot password · Graveyard Broker" };

export default function ForgotPasswordPage() {
  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center gap-6 px-6 py-16">
      <h1 className="font-display text-3xl font-semibold">Forgot your password?</h1>
      <p className="text-sm text-bone-muted">Enter your account email and we&apos;ll send a link to choose a new password.</p>
      <ForgotPasswordForm />
      <Link href="/sign-in" className="text-sm text-amber underline">
        Back to sign in
      </Link>
    </main>
  );
}
