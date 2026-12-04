import type { Metadata } from "next";
import { SubmitButton } from "@/components/submit-button";
import { FormSkeleton, Reveal } from "@/components/skeleton";
import Link from "next/link";
import { notFound } from "next/navigation";
import { VerdictBadge } from "@/components/verdict-badge";
import { requireUser } from "@/lib/auth/session";
import { getOwnedListing, MAX_GENERATIONS, PIPELINE_LABELS } from "@/lib/listings";
import { AgreementChecks } from "@/components/agreement-checks";
import { publishAction, regenerateAction, saveListingAction, unpublishAction } from "./actions";
import { ListingForm } from "./listing-form";

export const metadata: Metadata = { title: "Listing editor · Graveyard Broker", robots: { index: false } };

export default function EditPage({ params, searchParams }: PageProps<"/listings/[id]/edit">) {
  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-6 py-10">
      <Reveal label="Loading the listing" fallback={<FormSkeleton fields={6} />}>
        <Editor params={params} searchParams={searchParams} />
      </Reveal>
    </main>
  );
}

async function Editor({ params, searchParams }: Pick<PageProps<"/listings/[id]/edit">, "params" | "searchParams">) {
  const { id } = await params;
  const sp = await searchParams;
  const user = await requireUser(`/listings/${id}/edit`);
  const owned = await getOwnedListing(user.id, id);
  if (!owned) notFound();
  const { listing, stored } = owned;
  const regenerationsLeft = MAX_GENERATIONS - listing.generations;
  const notice = typeof sp.notice === "string" ? sp.notice.slice(0, 200) : null;
  const live = Boolean(listing.publishedAt) && !listing.takenDownAt;

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="font-mono text-xs text-bone-muted">{stored.report.repo.fullName}</p>
          <h1 className="font-display text-3xl font-semibold">Listing editor</h1>
          <p className="mt-1 flex items-center gap-3 text-sm text-bone-muted">
            <VerdictBadge verdict={stored.verdict.verdict} /> Tracker column: {PIPELINE_LABELS[listing.status]} ·{" "}
            {live ? "Published" : listing.takenDownAt ? "Taken down" : "Not published"}
          </p>
        </div>
        <div className="flex flex-wrap gap-3 text-sm">
          <Link href={`/scans/${listing.scanId}`} className="rounded border border-bone-muted/30 px-3 py-2">
            Back to the report
          </Link>
          {live && (
            <Link href={`/l/${listing.slug}`} className="rounded border border-bone-muted/30 px-3 py-2">
              View the public page
            </Link>
          )}
        </div>
      </header>

      {notice && (
        <p role="status" className="rounded border border-amber/40 bg-amber/10 p-3 text-sm">
          {notice}
        </p>
      )}
      {listing.takenDownAt && (
        <p role="alert" className="rounded border border-red-400/40 bg-red-400/10 p-3 text-sm">
          This listing was taken down after a report and can&apos;t be republished. Contact support if you think this is a mistake.
        </p>
      )}

      <div className="grid gap-8 lg:grid-cols-[1fr_20rem]">
        <section aria-labelledby="draft-heading" className="rounded-lg border border-bone-muted/15 bg-slate-raised p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h2 id="draft-heading" className="font-display text-xl font-semibold">
              Draft
            </h2>
            <p className="text-xs text-bone-muted">
              {listing.draftSource === "ai" ? "Written by the AI model from scan facts only." : "Built from a template using scan facts."}
            </p>
          </div>
          <ListingForm
            key={listing.updatedAt.toISOString()}
            action={saveListingAction.bind(null, id)}
            initial={{
              title: listing.title,
              summary: listing.summary,
              included: listing.included,
              stack: listing.stack,
              blockersNote: listing.blockersNote,
              category: listing.category,
              priceLow: listing.priceLow,
              priceHigh: listing.priceHigh,
            }}
            suggested={{ low: stored.range.low, high: stored.range.high }}
          />
          <form action={regenerateAction.bind(null, id)} className="mt-6 border-t border-bone-muted/15 pt-4">
            <SubmitButton pendingLabel="Regenerating…" disabled={regenerationsLeft <= 0} className="rounded border border-bone-muted/30 px-3 py-2 text-sm disabled:opacity-50">
              Regenerate the draft
            </SubmitButton>
            <span className="ml-3 text-xs text-bone-muted">
              {regenerationsLeft > 0 ? `${regenerationsLeft} of 3 regenerations left. This replaces unsaved and saved edits.` : "No regenerations left for this scan."}
            </span>
          </form>
        </section>

        <aside className="flex flex-col gap-4">
          {live ? (
            <section className="rounded-lg border border-bone-muted/15 bg-slate-raised p-5">
              <h2 className="font-display text-lg font-semibold">Published</h2>
              <p className="mt-2 break-all font-mono text-xs text-bone-muted">/l/{listing.slug}</p>
              <form action={unpublishAction.bind(null, id)} className="mt-4">
                <SubmitButton pendingLabel="Unpublishing…" className="rounded border border-bone-muted/30 px-3 py-2 text-sm">
                  Unpublish
                </SubmitButton>
              </form>
            </section>
          ) : !listing.takenDownAt ? (
            <section aria-labelledby="notice-heading" className="rounded-lg border border-amber/30 bg-slate-raised p-5">
              <h2 id="notice-heading" className="font-display text-lg font-semibold">
                Before you publish
              </h2>
              <form action={publishAction.bind(null, id)} className="mt-3 flex flex-col gap-3 text-sm">
                {[
                  ["own", "I own this code or have the right to sell it."],
                  ["employer", "It was not written for an employer or client who may own it, or I have their permission."],
                  ["license", "I understand code already released under an open-source license stays available under it, so a buyer may not get exclusivity."],
                  ["advice", "I understand the report and price range are informational, not legal or financial advice, and Graveyard Broker is not a party to any sale."],
                ].map(([name, text]) => (
                  <label key={name} className="flex gap-2">
                    <input type="checkbox" name={name} required className="mt-1" />
                    <span>{text}</span>
                  </label>
                ))}
                <AgreementChecks userId={user.id} ids={["seller-agreement", "mutual-nda", "terms-of-use"]} />
                <SubmitButton pendingLabel="Publishing…" className="mt-2 rounded-md bg-amber px-4 py-2.5 font-medium text-slate">
                  Publish the listing page
                </SubmitButton>
              </form>
            </section>
          ) : null}
          <section className="rounded-lg border border-bone-muted/15 bg-slate-raised p-5 text-sm">
            <h2 className="font-display text-lg font-semibold">Tracker</h2>
            <p className="mt-2 text-bone-muted">Move this listing between columns and read buyer messages on the tracker.</p>
            <Link href={`/tracker/${id}`} className="mt-3 inline-block text-amber underline">
              Open the tracker card
            </Link>
          </section>
        </aside>
      </div>
    </div>
  );
}
