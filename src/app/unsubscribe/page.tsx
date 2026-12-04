import type { Metadata } from "next";
import { SubmitButton } from "@/components/submit-button";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { verifyUnsubscribeToken } from "@/lib/email-templates";
import { setEmailNotifications } from "@/lib/notifications";

export const metadata: Metadata = { title: "Email notifications · Graveyard Broker", robots: { index: false } };

async function unsubscribeAction(userId: string, token: string): Promise<void> {
  "use server";
  if (!verifyUnsubscribeToken(userId, token)) redirect("/unsubscribe?invalid=1");
  await setEmailNotifications(userId, false);
  redirect("/unsubscribe?done=1");
}

export default function UnsubscribePage({ searchParams }: PageProps<"/unsubscribe">) {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-6 px-6 py-16">
      <h1 className="font-display text-3xl font-semibold">Email notifications</h1>
      <Suspense fallback={null}>
        <Body searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Body({ searchParams }: Pick<PageProps<"/unsubscribe">, "searchParams">) {
  const sp = await searchParams;
  if (sp.done === "1") {
    return (
      <p role="status" className="text-sm">
        Done. You won&apos;t get emails about new inquiries, messages or reports. Account emails, like password resets, still
        arrive. You can turn notifications back on from your{" "}
        <Link href="/account" className="text-amber underline">
          account page
        </Link>
        .
      </p>
    );
  }
  const u = typeof sp.u === "string" ? sp.u : "";
  const t = typeof sp.t === "string" ? sp.t : "";
  const valid = /^[0-9a-f-]{36}$/.test(u) && /^[A-Za-z0-9_-]{20,100}$/.test(t) && verifyUnsubscribeToken(u, t);
  if (sp.invalid === "1" || !valid) {
    return <p role="alert" className="text-sm">This unsubscribe link isn&apos;t valid. You can change notifications from your account page.</p>;
  }
  return (
    <form action={unsubscribeAction.bind(null, u, t)} className="flex flex-col gap-4 text-sm">
      <p>Stop emails about new inquiries, messages and reports? Account emails, like password resets, still arrive.</p>
      <SubmitButton pendingLabel="Saving…" className="self-start rounded-md bg-amber px-5 py-2.5 font-medium text-slate">
        Stop notification emails
      </SubmitButton>
    </form>
  );
}
