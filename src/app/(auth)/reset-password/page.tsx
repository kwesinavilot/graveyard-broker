import type { Metadata } from "next";
import { Suspense } from "react";
import { ResetPasswordForm } from "../password-forms";

export const metadata: Metadata = { title: "Choose a new password · Graveyard Broker", robots: { index: false } };

export default function ResetPasswordPage({ searchParams }: PageProps<"/reset-password">) {
  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center gap-6 px-6 py-16">
      <h1 className="font-display text-3xl font-semibold">Choose a new password</h1>
      <Suspense fallback={null}>
        <Form searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Form({ searchParams }: Pick<PageProps<"/reset-password">, "searchParams">) {
  const sp = await searchParams;
  const token = typeof sp.token === "string" && /^[A-Za-z0-9_-]{10,200}$/.test(sp.token) ? sp.token : null;
  return <ResetPasswordForm token={token} invalid={typeof sp.error === "string"} />;
}
