"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { GitHubIcon, GoogleIcon } from "@/components/brand-icons";
import { authClient } from "@/lib/auth/client";
import { safeNext } from "@/lib/safe-next";

type Mode = "sign-in" | "sign-up";
type Provider = "github" | "google";

const providerLabels: Record<Provider, string> = {
  github: "Continue with GitHub",
  google: "Continue with Google",
};


export function AuthForm({ mode, providers }: { mode: Mode; providers: Provider[] }) {
  const router = useRouter();
  const params = useSearchParams();
  const next = safeNext(params.get("next"));
  const [error, setError] = useState<string | null>(null);
  const [checkEmail, setCheckEmail] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setPending(true);
    const form = new FormData(event.currentTarget);
    const email = String(form.get("email") ?? "");
    const password = String(form.get("password") ?? "");

    const result =
      mode === "sign-up"
        ? await authClient.signUp.email({
            name: String(form.get("name") ?? ""),
            email,
            password,
            // Verification links land on onboarding too.
            callbackURL: `/welcome?next=${encodeURIComponent(next)}`,
          })
        : await authClient.signIn.email({ email, password, callbackURL: next });

    setPending(false);
    if (result.error) {
      if (result.error.code === "EMAIL_NOT_VERIFIED") {
        setCheckEmail(email);
        return;
      }
      setError(result.error.message ?? "Something went wrong. Try again.");
      return;
    }
    // With verification on, sign-up creates the account but no session.
    if (mode === "sign-up" && !result.data?.token) {
      setCheckEmail(email);
      return;
    }
    // New accounts go through "What do you want to do?" first.
    router.push(mode === "sign-up" ? `/welcome?next=${encodeURIComponent(next)}` : next);
    router.refresh();
  }

  async function onSocial(provider: Provider) {
    setError(null);
    const result = await authClient.signIn.social({
      provider,
      callbackURL: next,
      newUserCallbackURL: `/welcome?next=${encodeURIComponent(next)}`,
    });
    if (result?.error) setError(result.error.message ?? "Sign-in failed. Try again.");
  }

  if (checkEmail) {
    return (
      <p role="status" className="rounded border border-revive/40 bg-revive/10 p-4 text-sm">
        We sent a confirmation link to <span className="font-mono">{checkEmail}</span>. Open it to finish signing in. It
        expires in one hour.
      </p>
    );
  }

  const inputClass =
    "rounded-md border border-bone-muted/40 bg-slate-raised px-4 py-3 text-sm placeholder:text-bone-muted";

  return (
    <div className="flex flex-col gap-6">
      {providers.length > 0 && (
        <div className="flex flex-col gap-3">
          {providers.map((provider) => (
            <button
              key={provider}
              type="button"
              onClick={() => onSocial(provider)}
              className="btn inline-flex items-center justify-center gap-2.5 rounded-md border border-bone-muted/40 px-4 py-3 text-sm font-medium hover:bg-slate-raised"
            >
              {provider === "github" ? <GitHubIcon className="h-5 w-5" /> : <GoogleIcon className="h-5 w-5" />}
              {providerLabels[provider]}
            </button>
          ))}
          <p className="text-center text-xs text-bone-muted">or use email</p>
        </div>
      )}

      <form onSubmit={onSubmit} className="flex flex-col gap-3">
        {mode === "sign-up" && (
          <>
            <label htmlFor="name" className="text-sm">
              Name
            </label>
            <input id="name" name="name" required autoComplete="name" className={inputClass} />
          </>
        )}
        <label htmlFor="email" className="text-sm">
          Email
        </label>
        <input
          id="email"
          name="email"
          type="email"
          required
          autoComplete="email"
          className={inputClass}
        />
        <label htmlFor="password" className="text-sm">
          Password
        </label>
        <input
          id="password"
          name="password"
          type="password"
          required
          minLength={mode === "sign-up" ? 10 : undefined}
          autoComplete={mode === "sign-up" ? "new-password" : "current-password"}
          aria-describedby={mode === "sign-up" ? "password-hint" : undefined}
          className={inputClass}
        />
        {mode === "sign-up" && (
          <p id="password-hint" className="text-xs text-bone-muted">
            At least 10 characters.
          </p>
        )}

        {mode === "sign-in" && (
          <Link href="/forgot-password" className="self-start text-xs text-bone-muted underline hover:text-amber">
            Forgot your password?
          </Link>
        )}
        {mode === "sign-in" && params.get("reset") === "1" && (
          <p role="status" className="text-sm text-revive">
            Password changed. Sign in with your new password.
          </p>
        )}
        {error && (
          <p role="alert" className="text-sm text-amber">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={pending}
          className="mt-2 rounded-md bg-amber px-5 py-3 font-medium text-slate disabled:opacity-60"
        >
          {pending ? "Working…" : mode === "sign-up" ? "Create account" : "Sign in"}
        </button>
      </form>

      <p className="text-sm text-bone-muted">
        {mode === "sign-up" ? (
          <>
            Already have an account?{" "}
            <Link href={`/sign-in?next=${encodeURIComponent(next)}`} className="text-amber underline">
              Sign in
            </Link>
          </>
        ) : (
          <>
            New here?{" "}
            <Link href={`/sign-up?next=${encodeURIComponent(next)}`} className="text-amber underline">
              Create an account
            </Link>
          </>
        )}
      </p>
    </div>
  );
}
