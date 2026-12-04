import { Lock, OctagonAlert } from "lucide-react";
import { TombstoneIcon } from "@/components/decor";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Notice } from "@/components/notice";
import { Bone, Reveal } from "@/components/skeleton";
import { readNotice } from "@/lib/notice";
import { categoryLabel } from "@/lib/categories";
import { SeverityBadge } from "@/components/verdict-badge";
import { getCurrentUser } from "@/lib/auth/session";
import { range as fmtRange, relativeDays, shortDate } from "@/lib/format";
import { getPublicListing } from "@/lib/listings";
import { AgreementChecks } from "@/components/agreement-checks";
import { SubmitButton } from "@/components/submit-button";
import { accessState, type AccessState } from "@/lib/access";
import { requestAccessAction, sendInquiryAction } from "./actions";
import { InquiryForm } from "./inquiry-form";

export async function generateMetadata({ params }: PageProps<"/l/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const data = await getPublicListing(slug);
  if (!data) return { title: "Listing not found · Graveyard Broker" };
  // Metadata is public, so it carries only teaser-level facts.
  return {
    title: `${data.listing.title} · Graveyard Broker`,
    description: `A project with a readiness score of ${data.stored.verdict.score.total}/100 and a condition report. Sign up to see the details.`,
  };
}

export default function ListingPage({ params, searchParams }: PageProps<"/l/[slug]">) {
  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-6 py-10">
      <Reveal label="Loading the listing" fallback={<ListingSkeleton />}>
        <Listing params={params} searchParams={searchParams} />
      </Reveal>
    </main>
  );
}

async function Listing({ params, searchParams }: Pick<PageProps<"/l/[slug]">, "params" | "searchParams">) {
  const { slug } = await params;
  const sp = await searchParams;
  const notice = readNotice(sp);
  const data = await getPublicListing(slug);
  if (!data) notFound();
  const { listing, stored, ownerName, ownerId, verifiedOwner } = data;
  const { report, verdict } = stored;
  // Members-only: signed-out visitors get the teaser, rendered from teaser fields only.
  const viewer = await getCurrentUser();
  if (!viewer) {
    return (
      <Teaser
        slug={slug}
        title={listing.title}
        category={categoryLabel(listing.category)}
        score={verdict.score.total}
        stack={report.stack.slice(0, 4)}
        days={report.hygiene.daysSinceLastPush}
        blockers={report.findings.filter((f) => f.severity === "blocker").length}
      />
    );
  }
  const access = await accessState(viewer.id, { id: listing.id, ownerId });
  const full = access === "owner" || access === "approved";
  const serious = report.findings.filter((f) => f.severity === "blocker" || f.severity === "high");
  const included = listing.included.split("\n").map((l) => l.trim()).filter(Boolean);

  return (
    <>
    {notice && <Notice message={notice.message} tone={notice.tone} className="mb-6" />}
    <article className="grid gap-10 lg:grid-cols-[1fr_22rem]">
      <div className="flex flex-col gap-8">
        <header>
          <p className="font-mono text-xs text-bone-muted">
            <a href={report.repo.url} target="_blank" rel="noopener noreferrer" className="hover:text-amber">
              {report.repo.fullName}
            </a>
          </p>
          <p className="mt-2 text-xs uppercase tracking-wide text-amber">{categoryLabel(listing.category)}</p>
          <h1 className="mt-1 font-display text-4xl font-semibold">{listing.title}</h1>
          <p className="mt-3 text-sm text-bone-muted">
            Listed by {ownerName}
            {verifiedOwner ? (
              <span className="ml-2 rounded border border-revive/50 px-1.5 py-0.5 text-xs text-revive">
                <span aria-hidden="true">✓ </span>Signed in with the GitHub account that owns this repo
              </span>
            ) : (
              <span className="ml-2 text-xs">(repo ownership not verified)</span>
            )}
            {listing.publishedAt && <> · published {shortDate(listing.publishedAt)}</>}
          </p>
        </header>

        <section aria-labelledby="summary">
          <h2 id="summary" className="sr-only">
            Summary
          </h2>
          <p className="whitespace-pre-line text-lg">{listing.summary}</p>
        </section>

        <section aria-labelledby="included-heading">
          <h2 id="included-heading" className="font-display text-xl font-semibold">
            What you get
          </h2>
          <ul className="mt-3 list-disc pl-5">
            {included.map((l) => (
              <li key={l}>{l}</li>
            ))}
          </ul>
          <p className="mt-3 text-sm">
            <span className="text-bone-muted">Stack:</span> {listing.stack}
          </p>
        </section>

        <section aria-labelledby="condition-heading" className="rounded-lg border border-bone-muted/15 bg-slate-raised p-5">
          <h2 id="condition-heading" className="font-display text-xl font-semibold">
            Condition report
          </h2>
          <p className="mt-1 text-xs text-bone-muted">
            From an automated scan of commit {report.repo.commitSha.slice(0, 7)} on {shortDate(report.scannedAt)}. It shows what was found, not a guarantee.
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-4">
            <span>
              Readiness <span className="font-mono">{verdict.score.total}/100</span>
            </span>
            <span className="text-sm text-bone-muted">Last commit {relativeDays(report.hygiene.daysSinceLastPush)}</span>
          </div>
          {full ? (
          <>
          <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
            <dt className="text-bone-muted">License</dt>
            <dd>{report.license.fileLicense ?? report.license.manifestLicenses[0]?.license ?? "none found"}</dd>
            <dt className="text-bone-muted">Dependencies</dt>
            <dd>
              {report.dependencies.total} direct, {report.dependencies.outdated} a major behind, {report.dependencies.vulnerable} with known vulnerabilities
            </dd>
            <dt className="text-bone-muted">Tests / CI</dt>
            <dd>
              {report.hygiene.tests.present ? "Tests found" : "No tests"} / {report.hygiene.ci.present ? "CI found" : "No CI"}
            </dd>
            <dt className="text-bone-muted">Setup docs</dt>
            <dd>{report.hygiene.readme.hasSetup ? "README has setup instructions" : "No setup instructions found"}</dd>
          </dl>
          <h3 className="mt-5 font-medium">Known issues</h3>
          {listing.blockersNote && <p className="mt-1 text-sm">{listing.blockersNote}</p>}
          {serious.length > 0 && (
            <ul className="mt-2 flex flex-col gap-1 text-sm">
              {serious.map((f) => (
                <li key={f.id} className="flex items-start gap-2">
                  <SeverityBadge severity={f.severity} /> <span>{f.title}</span>
                </li>
              ))}
            </ul>
          )}
          <h3 className="mt-5 font-medium">Not checked by the scan</h3>
          <ul className="mt-1 list-disc pl-5 text-sm text-bone-muted">
            {report.coverage.notChecked.map((n) => (
              <li key={n}>{n}</li>
            ))}
          </ul>
          </>
          ) : (
            <div className="mt-4 rounded-md border border-bone-muted/20 bg-slate p-4 text-sm">
              <p>
                <Lock aria-hidden="true" className="mr-1 inline h-3.5 w-3.5 -translate-y-px" />
                {serious.length > 0 ? `${serious.length} serious ${serious.length === 1 ? "issue" : "issues"} found. ` : ""}
                The full report (license, dependencies, every issue and what wasn&apos;t checked) is shared under a mutual NDA. Request access to see it
                and to message the seller.
              </p>
            </div>
          )}
        </section>
      </div>

      <aside className="flex flex-col gap-4">
        <section className="rounded-lg border border-amber/30 bg-slate-raised p-5">
          <h2 className="text-sm text-bone-muted">Asking range</h2>
          <p className="font-display text-2xl font-semibold">{fmtRange(listing.priceLow, listing.priceHigh)}</p>
          <p className="text-xs text-bone-muted">Set by the seller. Graveyard Broker is not a party to the sale and does not handle payment.</p>
        </section>
        <section className="rounded-lg border border-bone-muted/15 bg-slate-raised p-5">
          <h2 className="mb-3 font-display text-lg font-semibold">{full ? "Contact the seller" : "Request access"}</h2>
          <Suspense fallback={<Bone className="h-40 w-full" />}>
            {full ? (
              <InquiryArea listingId={listing.id} slug={slug} ownerId={ownerId} />
            ) : (
              <AccessArea listingId={listing.id} slug={slug} userId={viewer.id} access={access} />
            )}
          </Suspense>
        </section>
        <Link href={`/report-content?listing=${listing.id}`} className="text-xs text-bone-muted underline hover:text-amber">
          Report this listing (stolen or leaked code, misleading claims)
        </Link>
      </aside>
    </article>
    </>
  );
}

async function InquiryArea({ listingId, slug, ownerId }: { listingId: string; slug: string; ownerId: string }) {
  const user = await getCurrentUser();
  if (!user) {
    return (
      <div className="flex flex-col gap-3 text-sm">
        <p className="text-bone-muted">Sign in to message the seller. Conversations stay in your Messages.</p>
        <Link href={`/sign-in?next=${encodeURIComponent(`/l/${slug}`)}`} className="rounded-md bg-amber px-4 py-2.5 text-center font-medium text-slate">
          Sign in to send an inquiry
        </Link>
        <Link href={`/sign-up?next=${encodeURIComponent(`/l/${slug}`)}`} className="text-center text-amber underline">
          Create an account
        </Link>
      </div>
    );
  }
  if (user.id === ownerId) {
    return (
      <p className="text-sm text-bone-muted">
        This is your listing. Buyer messages appear on your{" "}
        <Link href={`/tracker/${listingId}`} className="text-amber underline">
          tracker card
        </Link>
        .
      </p>
    );
  }
  return <InquiryForm action={sendInquiryAction.bind(null, listingId, slug)} />;
}

async function AccessArea({ listingId, slug, userId, access }: { listingId: string; slug: string; userId: string; access: AccessState }) {
  if (access === "pending") {
    return <p role="status" className="text-sm">Request sent. The seller will approve or decline it; we&apos;ll email you.</p>;
  }
  if (access === "declined") {
    return (
      <p className="text-sm text-bone-muted">
        The seller declined your request.{" "}
        <Link href="/marketplace" className="text-amber underline">
          Browse other listings
        </Link>
        .
      </p>
    );
  }
  return (
    <form action={requestAccessAction.bind(null, listingId, slug)} className="flex flex-col gap-3">
      <p className="text-sm text-bone-muted">Both sides keep each other&apos;s non-public information confidential.</p>
      <AgreementChecks userId={userId} ids={["mutual-nda", "buyer-agreement", "terms-of-use"]} />
      <label htmlFor="note" className="text-sm">
        Note to the seller <span className="text-bone-muted">(optional)</span>
      </label>
      <textarea id="note" name="note" rows={3} maxLength={1000} className="rounded-md border border-bone-muted/40 bg-slate px-3 py-2 text-sm" />
      <SubmitButton pendingLabel="Sending…" className="rounded-md bg-amber px-4 py-2.5 font-medium text-slate">
        Request access
      </SubmitButton>
    </form>
  );
}

function ListingSkeleton() {
  return (
    <div className="grid gap-10 lg:grid-cols-[1fr_22rem]">
      <div className="flex flex-col gap-6">
        <Bone className="h-3 w-48" />
        <Bone className="h-10 w-3/4" />
        <Bone className="h-3 w-64" />
        <Bone className="h-20 w-full" />
        <Bone className="h-48 w-full" />
      </div>
      <div className="flex flex-col gap-4">
        <Bone className="h-28 w-full" />
        <Bone className="h-64 w-full" />
      </div>
    </div>
  );
}

function Teaser(p: { slug: string; title: string; category: string; score: number; stack: string[]; days: number; blockers: number }) {
  const next = encodeURIComponent(`/l/${p.slug}`);
  return (
    <article className="mx-auto flex max-w-2xl flex-col items-center gap-5 rounded-t-[4rem] border border-bone-muted/25 bg-slate-raised px-6 pb-10 pt-12 text-center">
      <TombstoneIcon className="h-7 w-7 text-bone-muted" />
      <p className="text-xs uppercase tracking-wide text-amber">{p.category}</p>
      <h1 className="font-display text-4xl font-semibold">{p.title}</h1>
      <div className="flex flex-wrap items-center justify-center gap-3">
        <span>
          Readiness <span className="font-mono">{p.score}/100</span>
        </span>
        <span className="text-sm text-bone-muted">Last commit {relativeDays(p.days)}</span>
      </div>
      {p.stack.length > 0 && <p className="text-sm text-bone-muted">Stack: {p.stack.join(", ")}</p>}
      {p.blockers > 0 && (
        <p className="text-sm text-red-300">
          <OctagonAlert aria-hidden="true" className="mr-1 inline h-3.5 w-3.5 -translate-y-px" />
          {p.blockers} {p.blockers === 1 ? "blocker" : "blockers"} found by the scan
        </p>
      )}
      <div aria-hidden="true" className="gated flex w-full flex-col gap-2 text-left text-sm">
        <p>Repo owner/hidden-repo · Listed by a seller · Asking $0,000 to $0,000</p>
        <p>Summary of the project, what the buyer gets, and the full condition report with every finding and its file.</p>
      </div>
      <p className="text-sm">
        <Lock aria-hidden="true" className="mr-1 inline h-3.5 w-3.5 -translate-y-px" />Create a free account to see the price, the repo, the seller, the full condition report, and to
        message the seller.
      </p>
      <div className="flex flex-wrap justify-center gap-3">
        <Link href={`/sign-up?next=${next}`} className="btn rounded-md bg-amber px-5 py-2.5 font-medium text-slate">
          Create an account
        </Link>
        <Link href={`/sign-in?next=${next}`} className="btn rounded-md border border-bone-muted/30 px-5 py-2.5">
          Sign in
        </Link>
      </div>
      <Link href="/marketplace" className="text-sm text-bone-muted underline hover:text-amber">
        ← Back to the marketplace
      </Link>
    </article>
  );
}
