import Link from "next/link";
import { Suspense } from "react";
import { getCurrentUser } from "@/lib/auth/session";
import { unreadCountFor } from "@/lib/messaging";
import { SignOutButton } from "./sign-out-button";

export function SiteHeader() {
  return (
    <header className="border-b border-bone-muted/15">
      <nav aria-label="Main" className="mx-auto flex w-full max-w-6xl flex-wrap items-center gap-x-5 gap-y-2 px-6 py-4 text-sm">
        <Link href="/" className="mr-auto font-display text-lg font-semibold">
          <span aria-hidden="true">🪦 </span>Graveyard Broker
        </Link>
        <Suspense fallback={<span className="text-bone-muted">…</span>}>
          <UserNav />
        </Suspense>
      </nav>
    </header>
  );
}

async function UserNav() {
  const user = await getCurrentUser();
  if (!user) {
    return (
      <>
        <Link href="/sample" className="hover:text-amber">
          Sample report
        </Link>
        <Link href="/sign-in" className="hover:text-amber">
          Sign in
        </Link>
        <Link href="/sign-up" className="rounded-md bg-amber px-3 py-1.5 font-medium text-slate">
          Create account
        </Link>
      </>
    );
  }
  const unread = await unreadCountFor(user.id);
  return (
    <>
      <Link href="/graveyard" className="hover:text-amber">
        Graveyard
      </Link>
      <Link href="/tracker" className="hover:text-amber">
        Tracker
      </Link>
      <Link href="/messages" className="hover:text-amber">
        Messages
        {unread > 0 && (
          <span className="ml-1 rounded-full bg-amber px-1.5 text-xs font-semibold text-slate">
            {unread}
            <span className="sr-only"> unread</span>
          </span>
        )}
      </Link>
      <Link href="/credits" className="hover:text-amber">
        Scans left: {user.credits}
      </Link>
      {user.role === "admin" && (
        <Link href="/admin" className="hover:text-amber">
          Admin
        </Link>
      )}
      <Link href="/account" className="text-bone-muted hover:text-amber">
        {user.name}
      </Link>
      <SignOutButton />
    </>
  );
}
