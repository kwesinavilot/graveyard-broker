import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Bone, Reveal } from "@/components/skeleton";
import { categoryLabel } from "@/lib/categories";
import { SeverityBadge, VerdictBadge } from "@/components/verdict-badge";
import { getCurrentUser } from "@/lib/auth/session";
import { range as fmtRange, relativeDays, shortDate } from "@/lib/format";
import { getPublicListing } from "@/lib/listings";
import { sendInquiryAction } from "./actions";
import { InquiryForm } from "./inquiry-form";

export async function generateMetadata({ params }: PageProps<"/l/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const data = await getPublicListing(slug);
  if (!data) return { title: "Listing not found · Graveyard Broker" };
  // Metadata is public, so it carries only teaser-level facts.
  return {
    title: `${data.listing.title} · Graveyard Broker`,
    description: `A ${data.stored.verdict.verdict} verdict project with a readiness score of ${data.stored.verdict.score.total}/100. Sign up to see the details.`,
  };
}

export default function ListingPage({ params }: PageProps<"/l/[slug]">) {
  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-6 py-10">
      <Reveal label="Loading the listing" fallback={<ListingSkeleton />}>
        <Listing params={params} />
      </Reveal>
    </main>
  );
}

async function Listing({ params }: Pick<PageProps<"/l/[slug]">, "params">) {
  const { slug } = await params;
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
        verdict={verdict.verdict}
        score={verdict.score.total}
        stack={report.stack.slice(0, 4)}
        days={report.hygiene.daysSinceLastPush}
        blockers={report.findings.filter((f) => f.severity === "blocker").length}
      />
    );
  }
  const serious = report.findings.filter((f) => f.severity === "blocker" || f.severity === "high");
  const included = listing.included.split("\n").map((l) => l.trim()).filter(Boolean);

  return (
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
            <VerdictBadge verdict={verdict.verdict} />
            <span>
              Readiness <span className="font-mono">{verdict.score.total}/100</span>
            </span>
            <span className="text-sm text-bone-muted">Last commit {relativeDays(report.hygiene.daysSinceLastPush)}</span>
          </div>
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
        </section>
      </div>

      <aside className="flex flex-col gap-4">
        <section className="rounded-lg border border-amber/30 bg-slate-raised p-5">
          <h2 className="text-sm text-bone-muted">Asking range</h2>
          <p className="font-display text-2xl font-semibold">{fmtRange(listing.priceLow, listing.priceHigh)}</p>
          <p className="text-xs text-bone-muted">Set by the seller. Graveyard Broker is not a party to the sale and does not handle payment.</p>
        </section>
        <section className="rounded-lg border border-bone-muted/15 bg-slate-raised p-5">
          <h2 className="mb-3 font-display text-lg font-semibold">Contact the seller</h2>
          <Suspense fallback={<Bone className="h-40 w-full" />}>
            <InquiryArea listingId={listing.id} slug={slug} ownerId={ownerId} />
          </Suspense>
        </section>
        <Link href={`/report-content?listing=${listing.id}`} className="text-xs text-bone-muted underline hover:text-amber">
          Report this listing (stolen or leaked code, misleading claims)
        </Link>
      </aside>
    </article>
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

function Teaser(p: { slug: string; title: string; category: string; verdict: "revive" | "sell" | "archive"; score: number; stack: string[]; days: number; blockers: number }) {
  const next = encodeURIComponent(`/l/${p.slug}`);
  return (
    <article className="mx-auto flex max-w-2xl flex-col items-center gap-5 rounded-t-[4rem] border border-bone-muted/25 bg-slate-raised px-6 pb-10 pt-12 text-center">
      <span aria-hidden="true" className="text-3xl">
        ✝
      </span>
      <p className="text-xs uppercase tracking-wide text-amber">{p.category}</p>
      <h1 className="font-display text-4xl font-semibold">{p.title}</h1>
      <div className="flex flex-wrap items-center justify-center gap-3">
        <VerdictBadge verdict={p.verdict} />
        <span>
          Readiness <span className="font-mono">{p.score}/100</span>
        </span>
        <span className="text-sm text-bone-muted">Last commit {relativeDays(p.days)}</span>
      </div>
      {p.stack.length > 0 && <p className="text-sm text-bone-muted">Stack: {p.stack.join(", ")}</p>}
      {p.blockers > 0 && (
        <p className="text-sm text-red-300">
          <span aria-hidden="true">⛔ </span>
          {p.blockers} {p.blockers === 1 ? "blocker" : "blockers"} found by the scan
        </p>
      )}
      <div aria-hidden="true" className="gated flex w-full flex-col gap-2 text-left text-sm">
        <p>Repo owner/hidden-repo · Listed by a seller · Asking $0,000 to $0,000</p>
        <p>Summary of the project, what the buyer gets, and the full condition report with every finding and its file.</p>
      </div>
      <p className="text-sm">
        <span aria-hidden="true">🔒 </span>Create a free account to see the price, the repo, the seller, the full condition report, and to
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
