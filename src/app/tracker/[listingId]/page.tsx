import type { Metadata } from "next";
import { SubmitButton } from "@/components/submit-button";
import { ListSkeleton, Reveal } from "@/components/skeleton";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth/session";
import { money, range, shortDate } from "@/lib/format";
import { getOwnedListing, listNotes, PIPELINE, PIPELINE_LABELS } from "@/lib/listings";
import { threadsForListing } from "@/lib/messaging";
import { accessRequestsForListing } from "@/lib/access";
import { HANDOVER_ITEMS } from "@/lib/handover";
import { addNoteAction, decideAccessAction, deleteNoteAction, moveCardFormAction, setAutoApproveAction, toggleHandoverAction } from "../actions";

export const metadata: Metadata = { title: "Tracker card · Graveyard Broker", robots: { index: false } };

export default function CardPage({ params }: PageProps<"/tracker/[listingId]">) {
  return (
    <main className="mx-auto w-full max-w-4xl flex-1 px-6 py-10">
      <Reveal label="Loading the card" fallback={<ListSkeleton rows={3} />}>
        <CardDetail params={params} />
      </Reveal>
    </main>
  );
}

async function CardDetail({ params }: Pick<PageProps<"/tracker/[listingId]">, "params">) {
  const { listingId } = await params;
  const user = await requireUser(`/tracker/${listingId}`);
  const owned = await getOwnedListing(user.id, listingId);
  if (!owned) notFound();
  const { listing, stored } = owned;
  const [notes, threads, requests] = await Promise.all([listNotes(listingId), threadsForListing(user.id, listingId), accessRequestsForListing(user.id, listingId)]);
  const pendingRequests = requests.filter((r) => r.status === "pending");

  return (
    <div className="flex flex-col gap-8">
      <header>
        <Link href="/tracker" className="text-sm text-bone-muted hover:text-amber">
          ← Tracker
        </Link>
        <h1 className="mt-2 font-display text-3xl font-semibold">{listing.title}</h1>
        <p className="font-mono text-xs text-bone-muted">{stored.report.repo.fullName}</p>
        <p className="mt-2 text-sm text-bone-muted">
          Asking {range(listing.priceLow, listing.priceHigh)} ·{" "}
          <Link href={`/listings/${listingId}/edit`} className="text-amber underline">
            Edit listing
          </Link>
          {listing.publishedAt && !listing.takenDownAt && (
            <>
              {" · "}
              <Link href={`/l/${listing.slug}`} className="text-amber underline">
                Public page
              </Link>
            </>
          )}
        </p>
        <form action={moveCardFormAction.bind(null, listingId)} className="mt-4 flex items-center gap-2 text-sm">
          <label htmlFor="status">Column</label>
          <select id="status" name="status" defaultValue={listing.status} className="rounded border border-bone-muted/30 bg-slate-raised px-2 py-1">
            {PIPELINE.map((s) => (
              <option key={s} value={s}>
                {PIPELINE_LABELS[s]}
              </option>
            ))}
          </select>
          <SubmitButton pendingLabel="Moving…" className="rounded border border-bone-muted/30 px-3 py-1">
            Move
          </SubmitButton>
        </form>
      </header>

      {listing.status === "sold" && (
        <section aria-labelledby="handover-heading" className="rounded-lg border border-revive/30 bg-slate-raised p-5">
          <h2 id="handover-heading" className="font-display text-xl font-semibold">
            Handover checklist
            <span className="ml-2 text-sm font-normal text-bone-muted">
              {listing.handover.length} of {HANDOVER_ITEMS.length} done
            </span>
          </h2>
          <ul className="mt-3 flex flex-col gap-2 text-sm">
            {HANDOVER_ITEMS.map((item) => {
              const done = listing.handover.includes(item.id);
              return (
                <li key={item.id} className={done ? "fix-rise" : undefined}>
                  <form action={toggleHandoverAction.bind(null, listingId, item.id)} className="flex items-start gap-2">
                    <SubmitButton role="checkbox" aria-checked={done} className={`mt-0.5 h-5 w-5 shrink-0 rounded border text-xs ${done ? "border-revive bg-revive/20 text-revive" : "border-bone-muted/40"}`}>
                      {done ? "✓" : ""}
                      <span className="sr-only">{item.label}</span>
                    </SubmitButton>
                    <span className={done ? "text-bone-muted line-through" : ""}>{item.label}</span>
                  </form>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <section aria-labelledby="access-heading">
        <h2 id="access-heading" className="font-display text-xl font-semibold">
          Access requests{pendingRequests.length > 0 && <span className="ml-2 rounded-full bg-amber px-2 text-sm text-slate">{pendingRequests.length} waiting</span>}
        </h2>
        <p className="text-sm text-bone-muted">
          Buyers accept the Mutual NDA and Buyer Agreement before they see the full report or message you.
        </p>
        <form action={setAutoApproveAction.bind(null, listingId, !listing.autoApprove)} className="mt-2">
          <SubmitButton pendingLabel="Saving…" role="switch" aria-checked={listing.autoApprove} className="rounded border border-bone-muted/30 px-3 py-1.5 text-sm">
            Approve requests automatically: {listing.autoApprove ? "On" : "Off"}
          </SubmitButton>
        </form>
        {requests.length === 0 ? (
          <p className="mt-3 text-sm text-bone-muted">No requests yet.</p>
        ) : (
          <ul className="mt-3 flex flex-col divide-y divide-bone-muted/10 rounded-lg border border-bone-muted/15">
            {requests.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center gap-3 p-4 text-sm">
                <span className="flex-1">
                  <span className="font-medium">{r.buyerName}</span>
                  <span className="ml-2 text-xs text-bone-muted">{shortDate(r.createdAt)}</span>
                  {r.note && <span className="block whitespace-pre-wrap text-bone-muted">{r.note}</span>}
                </span>
                {r.status === "pending" ? (
                  <>
                    <form action={decideAccessAction.bind(null, listingId, r.id, true)}>
                      <SubmitButton pendingLabel="Approving…" className="rounded bg-revive/20 px-3 py-1.5 text-xs font-medium text-revive">
                        Approve
                      </SubmitButton>
                    </form>
                    <form action={decideAccessAction.bind(null, listingId, r.id, false)}>
                      <SubmitButton pendingLabel="Declining…" className="rounded border border-bone-muted/30 px-3 py-1.5 text-xs">
                        Decline
                      </SubmitButton>
                    </form>
                  </>
                ) : (
                  <span className={`text-xs ${r.status === "approved" ? "text-revive" : "text-bone-muted"}`}>{r.status === "approved" ? "Approved" : "Declined"}</span>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="buyers-heading">
        <h2 id="buyers-heading" className="font-display text-xl font-semibold">
          Buyers ({threads.length})
        </h2>
        {threads.length === 0 ? (
          <p className="mt-2 text-sm text-bone-muted">No inquiries yet. Buyers who use the form on your listing page appear here.</p>
        ) : (
          <ul className="mt-3 flex flex-col divide-y divide-bone-muted/10 rounded-lg border border-bone-muted/15">
            {threads.map((t) => (
              <li key={t.id}>
                <Link href={`/messages/${t.id}`} className="flex flex-wrap items-center gap-3 p-4 hover:bg-slate-raised">
                  <span className="flex-1 font-medium">{t.buyerName}</span>
                  {t.acceptedOffer ? (
                    <span className="rounded border border-revive/50 px-1.5 text-xs text-revive">Accepted {money(t.acceptedOffer)}</span>
                  ) : t.openOffer ? (
                    <span className="rounded border border-amber/50 px-1.5 text-xs text-amber">Open offer {money(t.openOffer)}</span>
                  ) : (
                    t.offer && <span className="text-sm text-bone-muted">Range given: {t.offer}</span>
                  )}
                  {t.unread > 0 && <span className="rounded-full bg-amber px-2 text-xs font-semibold text-slate">{t.unread} new</span>}
                  <span className="text-xs text-bone-muted">{shortDate(t.lastMessageAt)}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="notes-heading">
        <h2 id="notes-heading" className="font-display text-xl font-semibold">
          Private notes
        </h2>
        <p className="text-sm text-bone-muted">Only you see these. Use them for calls, emails and offers that happen outside the app.</p>
        <form action={addNoteAction.bind(null, listingId)} className="mt-3 flex flex-col gap-2">
          <label htmlFor="note" className="sr-only">
            New note
          </label>
          <textarea id="note" name="body" rows={3} maxLength={2000} required placeholder="e.g. Call with Sam on Tuesday, offered $800" className="rounded-md border border-bone-muted/40 bg-slate px-3 py-2 text-sm" />
          <SubmitButton pendingLabel="Saving…" className="self-start rounded-md bg-amber px-4 py-2 text-sm font-medium text-slate">
            Add note
          </SubmitButton>
        </form>
        <ul className="mt-4 flex flex-col gap-3">
          {notes.map((n) => (
            <li key={n.id} className="rounded-md border border-bone-muted/15 bg-slate-raised p-3 text-sm">
              <p className="whitespace-pre-wrap">{n.body}</p>
              <div className="mt-2 flex items-center justify-between text-xs text-bone-muted">
                <span>{shortDate(n.createdAt)}</span>
                <form action={deleteNoteAction.bind(null, listingId, n.id)}>
                  <SubmitButton className="underline hover:text-amber">
                    Delete note
                  </SubmitButton>
                </form>
              </div>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
