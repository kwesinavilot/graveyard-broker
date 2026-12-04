import Link from "next/link";
import type { Metadata } from "next";
import { SubmitButton } from "@/components/submit-button";
import { FormSkeleton, Reveal } from "@/components/skeleton";
import { MotionToggle } from "@/components/motion-toggle";
import { requireUser } from "@/lib/auth/session";
import { emailConfigured } from "@/lib/email";
import { listSavedSearches } from "@/lib/saved-searches";
import { deleteAccountAction, deleteSavedSearchAction, setNotificationsAction } from "./actions";

export const metadata: Metadata = { title: "Account · Graveyard Broker", robots: { index: false } };

export default function AccountPage({ searchParams }: PageProps<"/account">) {
  return (
    <main className="mx-auto w-full max-w-2xl flex-1 px-6 py-10">
      <h1 className="font-display text-3xl font-semibold">Account</h1>
      <Reveal label="Loading" fallback={<div className="mt-6"><FormSkeleton fields={3} /></div>}>
        <Account searchParams={searchParams} />
      </Reveal>
    </main>
  );
}

async function Account({ searchParams }: Pick<PageProps<"/account">, "searchParams">) {
  const user = await requireUser("/account");
  const sp = await searchParams;
  return (
    <div className="mt-6 flex flex-col gap-8">
      <section className="rounded-lg border border-bone-muted/15 bg-slate-raised p-5 text-sm">
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2">
          <dt className="text-bone-muted">Name</dt>
          <dd>{user.name}</dd>
          <dt className="text-bone-muted">Email</dt>
          <dd>{user.email}</dd>
          <dt className="text-bone-muted">Scans left</dt>
          <dd>{user.credits}</dd>
        </dl>
        <p className="mt-3 text-xs text-bone-muted">Your email is never shown on public listing pages or to buyers.</p>
        <Link href="/welcome?next=/account" className="mt-3 inline-block text-sm text-amber underline">
          Change what you buy or sell
        </Link>
        <Link href="/account/agreements" className="mt-1 block text-sm text-amber underline">
          Agreements you&apos;ve accepted
        </Link>
      </section>

      <section aria-labelledby="email-heading" className="rounded-lg border border-bone-muted/15 bg-slate-raised p-5">
        <h2 id="email-heading" className="font-display text-xl font-semibold">
          Email notifications
        </h2>
        <p className="mt-1 text-sm text-bone-muted">
          Emails about new inquiries and messages{user.role === "admin" ? ", and new reports" : ""}. At most one per conversation every 15
          minutes. Account emails, like password resets, are always sent.
        </p>
        {(sp.notice === "notify-on" || sp.notice === "notify-off") && (
          <p role="status" className="mt-2 text-sm text-revive">
            Saved.
          </p>
        )}
        <form action={setNotificationsAction.bind(null, !user.emailNotifications)} className="mt-3">
          <SubmitButton role="switch" aria-checked={user.emailNotifications} className="rounded border border-bone-muted/30 px-3 py-2 text-sm">
            Notification emails: {user.emailNotifications ? "On" : "Off"}
          </SubmitButton>
        </form>
        {!emailConfigured() && <p className="mt-2 text-xs text-amber">Email isn&apos;t set up on this deployment yet, so nothing is sent.</p>}
      </section>

      <SavedSearches userId={user.id} />

      <section aria-labelledby="motion-heading" className="rounded-lg border border-bone-muted/15 bg-slate-raised p-5">
        <h2 id="motion-heading" className="font-display text-xl font-semibold">
          Motion
        </h2>
        <p className="mt-1 text-sm text-bone-muted">Turn off every animation on this device. Your system&apos;s reduced-motion setting is always respected too.</p>
        <MotionToggle />
      </section>

      <section aria-labelledby="delete-heading" className="rounded-lg border border-red-400/30 bg-slate-raised p-5">
        <h2 id="delete-heading" className="font-display text-xl font-semibold">
          Delete my data
        </h2>
        <p className="mt-1 text-sm text-bone-muted">
          Deletes your account, scans, listings (they go offline), conversations, notes and credit history. This can&apos;t be undone.
        </p>
        {sp.notice === "confirm" && (
          <p role="alert" className="mt-3 text-sm text-amber">
            Type your email exactly to confirm.
          </p>
        )}
        <form action={deleteAccountAction} className="mt-4 flex flex-col gap-2">
          <label htmlFor="confirmEmail" className="text-sm">
            Type <span className="font-mono">{user.email}</span> to confirm
          </label>
          <input id="confirmEmail" name="confirmEmail" type="email" autoComplete="off" required className="rounded-md border border-bone-muted/40 bg-slate px-3 py-2 text-sm" />
          <SubmitButton pendingLabel="Deleting…" className="self-start rounded-md bg-red-400/20 px-4 py-2 text-sm font-medium text-red-200">
            Delete everything
          </SubmitButton>
        </form>
      </section>
    </div>
  );
}

async function SavedSearches({ userId }: { userId: string }) {
  const searches = await listSavedSearches(userId);
  return (
    <section aria-labelledby="searches-heading" className="rounded-lg border border-bone-muted/15 bg-slate-raised p-5">
      <h2 id="searches-heading" className="font-display text-xl font-semibold">
        Saved searches
      </h2>
      <p className="mt-1 text-sm text-bone-muted">We email you when a new listing matches. Save one from the marketplace.</p>
      {searches.length === 0 ? (
        <p className="mt-3 text-sm text-bone-muted">
          None yet.{" "}
          <Link href="/marketplace" className="text-amber underline">
            Browse the marketplace
          </Link>
        </p>
      ) : (
        <ul className="mt-3 flex flex-col gap-2 text-sm">
          {searches.map((s) => (
            <li key={s.id} className="flex items-center justify-between gap-3">
              <Link
                href={`/marketplace?${new URLSearchParams({ ...(s.q && { q: s.q }), ...(s.category && { category: s.category }), ...(s.verdict && { verdict: s.verdict }) }).toString()}`}
                className="hover:text-amber"
              >
                {s.label}
              </Link>
              <form action={deleteSavedSearchAction.bind(null, s.id)}>
                <SubmitButton pendingLabel="Deleting…" className="text-xs text-bone-muted underline hover:text-amber">
                  Delete<span className="sr-only"> saved search {s.label}</span>
                </SubmitButton>
              </form>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
