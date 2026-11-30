import type { Metadata } from "next";
import { Suspense } from "react";
import { enabledSocialProviders } from "@/lib/auth/config";
import { AuthForm } from "../auth-form";

export const metadata: Metadata = { title: "Create an account · Graveyard Broker" };

export default function SignUpPage() {
  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center gap-6 px-6 py-16">
      <h1 className="font-display text-3xl font-semibold">Create an account</h1>
      <p className="text-sm text-bone-muted">
        You need an account to save scans, publish a listing, track deals and message
        sellers.
      </p>
      <Suspense>
        <AuthForm mode="sign-up" providers={enabledSocialProviders} />
      </Suspense>
    </main>
  );
}
