import type { Metadata } from "next";
import { Suspense } from "react";
import { enabledSocialProviders } from "@/lib/auth/config";
import { AuthForm } from "../auth-form";

export const metadata: Metadata = { title: "Sign in · Graveyard Broker" };

export default function SignInPage() {
  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center gap-6 px-6 py-16">
      <h1 className="font-display text-3xl font-semibold">Sign in</h1>
      <Suspense>
        <AuthForm mode="sign-in" providers={enabledSocialProviders} />
      </Suspense>
    </main>
  );
}
