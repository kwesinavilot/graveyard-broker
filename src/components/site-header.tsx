import { TombstoneIcon } from "@/components/decor";
import Link from "next/link";
import { Suspense } from "react";
import { getCurrentUser } from "@/lib/auth/session";
import { unreadCountFor } from "@/lib/messaging";
import { NavLink } from "./nav-link";
import { Bone } from "./skeleton";
import { SignOutButton } from "./sign-out-button";

export function SiteHeader() {
  return (
    <header className="border-b border-bone-muted/15">
      <nav aria-label="Main" className="mx-auto flex w-full max-w-6xl flex-wrap items-center gap-x-5 gap-y-2 px-6 py-4 text-sm">
        <Link href="/" className="mr-auto font-display text-lg font-semibold">
          <TombstoneIcon className="mr-1.5 inline h-5 w-5 -translate-y-0.5 text-amber" />Graveyard Broker
        </Link>
        {/* usePathname (active state) is request data, so it sits behind Suspense. */}
        <Suspense
          fallback={
            <Link href="/marketplace" className="hover:text-amber">
              Marketplace
            </Link>
          }
        >
          <NavLink href="/marketplace">Marketplace</NavLink>
        </Suspense>
        <Suspense fallback={<NavSkeleton />}>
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
        <NavLink href="/sample">
          Sample report
        </NavLink>
        <NavLink href="/sign-in">
          Sign in
        </NavLink>
        <Link href="/sign-up" className="rounded-md bg-amber px-3 py-1.5 font-medium text-slate">
          Create account
        </Link>
      </>
    );
  }
  const unread = await unreadCountFor(user.id);
  return (
    <>
      <NavLink href="/graveyard">
        My repos
      </NavLink>
      <NavLink href="/tracker">
        Tracker
      </NavLink>
      <NavLink href="/messages">
        Messages
        {unread > 0 && (
          <span className="ml-1 rounded-full bg-amber px-1.5 text-xs font-semibold text-slate">
            {unread}
            <span className="sr-only"> unread</span>
          </span>
        )}
      </NavLink>
      <NavLink href="/earnings">
        Earnings
      </NavLink>
      <NavLink href="/credits">
        Scans left: {user.credits}
      </NavLink>
      {user.role === "admin" && (
        <NavLink href="/admin">
          Admin
        </NavLink>
      )}
      <NavLink href="/account" className="text-bone-muted">
        {user.name}
      </NavLink>
      <SignOutButton />
    </>
  );
}

function NavSkeleton() {
  return (
    <span className="flex items-center gap-4" aria-hidden="true">
      <Bone className="h-4 w-16" />
      <Bone className="h-4 w-16" />
      <Bone className="h-7 w-24 rounded-md" />
    </span>
  );
}
