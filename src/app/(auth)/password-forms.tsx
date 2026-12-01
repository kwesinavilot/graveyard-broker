"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { authClient } from "@/lib/auth/client";

const input = "rounded-md border border-bone-muted/40 bg-slate-raised px-4 py-3 text-sm";
const button = "mt-2 rounded-md bg-amber px-5 py-3 font-medium text-slate disabled:opacity-60";

export function ForgotPasswordForm() {
  const [sent, setSent] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setPending(true);
    setError(null);
    const email = String(new FormData(e.currentTarget).get("email") ?? "");
    const res = await authClient.requestPasswordReset({ email, redirectTo: "/reset-password" });
    setPending(false);
    // Same message whether or not the account exists.
    if (res.error && res.error.status !== 400) setError("Something went wrong. Try again in a minute.");
    else setSent(true);
  }

  if (sent) {
    return (
      <p role="status" className="rounded border border-revive/40 bg-revive/10 p-3 text-sm">
        If an account uses that address, a reset link is on its way. It expires in one hour.
      </p>
    );
  }
  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-3">
      <label htmlFor="email" className="text-sm">
        Email
      </label>
      <input id="email" name="email" type="email" required autoComplete="email" className={input} />
      {error && (
        <p role="alert" className="text-sm text-amber">
          {error}
        </p>
      )}
      <button type="submit" disabled={pending} className={button}>
        {pending ? "Sending…" : "Send reset link"}
      </button>
    </form>
  );
}

export function ResetPasswordForm({ token, invalid }: { token: string | null; invalid: boolean }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (invalid || !token) {
    return (
      <p role="alert" className="text-sm">
        This reset link is invalid or has expired.{" "}
        <Link href="/forgot-password" className="text-amber underline">
          Ask for a new one
        </Link>
        .
      </p>
    );
  }

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const newPassword = String(form.get("password") ?? "");
    if (newPassword !== String(form.get("confirm") ?? "")) {
      setError("The passwords don't match.");
      return;
    }
    setPending(true);
    setError(null);
    const res = await authClient.resetPassword({ newPassword, token: token! });
    setPending(false);
    if (res.error) {
      setError(res.error.message ?? "This reset link is invalid or has expired.");
      return;
    }
    router.push("/sign-in?reset=1");
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-3">
      <label htmlFor="password" className="text-sm">
        New password
      </label>
      <input id="password" name="password" type="password" required minLength={10} autoComplete="new-password" aria-describedby="pw-hint" className={input} />
      <p id="pw-hint" className="text-xs text-bone-muted">
        At least 10 characters. You&apos;ll be signed out on other devices.
      </p>
      <label htmlFor="confirm" className="text-sm">
        Confirm new password
      </label>
      <input id="confirm" name="confirm" type="password" required minLength={10} autoComplete="new-password" className={input} />
      {error && (
        <p role="alert" className="text-sm text-amber">
          {error}
        </p>
      )}
      <button type="submit" disabled={pending} className={button}>
        {pending ? "Saving…" : "Set new password"}
      </button>
    </form>
  );
}
