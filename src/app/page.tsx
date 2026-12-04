import { Activity, BookOpen, FlaskConical, KeyRound, Package, ScrollText } from "lucide-react";
import { PumpkinIcon } from "@/components/decor";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AudienceTabs } from "@/components/landing/audience-tabs";
import { MarketPreview } from "@/components/landing/market-preview";
import { PlatformStats } from "@/components/landing/platform-stats";
import { ReportPreview } from "@/components/landing/report-preview";
import { RunningPumpkins } from "@/components/landing/running-pumpkins";
import { CardGridSkeleton } from "@/components/skeleton";
import { getCurrentUser } from "@/lib/auth/session";
import { clientIpHash, readVisitorId } from "@/lib/request";
import { freeScanAvailable } from "@/lib/scan-service";
import { ScanForm } from "./scan-form";

export const metadata: Metadata = {
  title: "Graveyard Broker · Find out if your old repo can still sell",
  description:
    "Paste a public GitHub repo. Get a revive, sell or archive verdict, the fixes that block a sale, an estimated value range and a listing you can publish. First scan free.",
  openGraph: {
    title: "Find out if your old repo can still sell",
    description: "A code-level condition report, a verdict, a fix list and a ready listing for your abandoned GitHub repos. First scan free.",
    type: "website",
  },
};

const CHECKS = [
  { Icon: KeyRound, title: "Leaked secrets", body: "17 key formats plus an entropy check. You get the file and line, never the value." },
  { Icon: ScrollText, title: "License", body: "Missing, unclear or conflicting licenses, including copyleft dependencies." },
  { Icon: Package, title: "Dependencies", body: "Outdated packages and known vulnerabilities across npm, PyPI, Go, Rust, PHP and Ruby." },
  { Icon: BookOpen, title: "Docs and setup", body: "Whether a buyer could run it from the README alone." },
  { Icon: FlaskConical, title: "Tests and CI", body: "Whether there's anything to prove the code still works." },
  { Icon: Activity, title: "Activity", body: "Last commit, recent work, stars and forks." },
];

const FAQ = [
  {
    q: "Is my code safe?",
    a: "We only read public repos, with a read-only token. If the scan finds a key, we store the file, line and rule name, never the key itself, and it is never sent to the AI model.",
  },
  {
    q: "How accurate is the value range?",
    a: "It's an estimate, not an appraisal. It comes from your readiness score, traction and stack, based on public asking prices for small projects, and the report shows the factors that moved it. We never show a single price.",
  },
  {
    q: "Do you handle the sale or the payment?",
    a: "No. We help you get ready, list the project and talk to buyers under a mutual NDA. You and the buyer agree the price and payment yourselves. Escrow is on the roadmap.",
  },
  {
    q: "What does it cost?",
    a: "Your first scan is free and doesn't need an account. After that, scans are $10 each. Listing a project, messaging buyers and re-scanning a commit you've already scanned are free.",
  },
  {
    q: "What isn't checked?",
    a: "Git history, whether the code actually builds or its tests pass, and code quality. Every report lists exactly what was and wasn't checked.",
  },
  {
    q: "Can I scan private repos?",
    a: "Not yet. Private repos need broader GitHub access and a stricter security review, so we've kept the scanner to public repos.",
  },
];

export default function Home({ searchParams }: PageProps<"/">) {
  return (
    <main className="flex flex-1 flex-col">
      {/* Hero */}
      <section className="relative overflow-hidden">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[radial-gradient(60%_50%_at_75%_20%,rgba(255,138,61,0.14),transparent_70%)]" />
        <div className="relative mx-auto grid w-full max-w-6xl items-center gap-12 px-6 pb-44 pt-12 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] lg:gap-16 lg:pt-20">
          <div id="scan" className="flex scroll-mt-24 flex-col gap-6">
            <Suspense fallback={null}>
              <WelcomeBanner searchParams={searchParams} />
            </Suspense>
            <p className="text-sm font-medium uppercase tracking-wide text-amber">For abandoned side projects, startups and client tools</p>
            <h1 className="font-display text-4xl font-semibold leading-[1.1] sm:text-5xl lg:text-6xl">
              Find out if your old repo can still sell.
            </h1>
            <p className="max-w-xl text-lg text-bone-muted">
              Paste a public GitHub repo. In under a minute you get a verdict (revive, sell or archive), the fixes that block a sale, an
              estimated value range and a listing you can publish.
            </p>
            <AudienceTabs
              sell={
                <div className="flex flex-col gap-4">
                  <ScanForm />
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-bone-muted">
                    <Suspense fallback={<span aria-hidden="true" className="skeleton inline-block h-4 w-64 rounded" />}>
                      <Allowance />
                    </Suspense>
                  </div>
                  <ul className="flex flex-wrap gap-x-5 gap-y-2 text-xs text-bone-muted">
                    {["Public repos only", "Secret values never stored", "Every finding links to the file and line"].map((t) => (
                      <li key={t} className="flex items-center gap-1.5">
                        <span aria-hidden="true" className="text-revive">
                          ✓
                        </span>
                        {t}
                      </li>
                    ))}
                  </ul>
                </div>
              }
              buy={
                <div className="flex flex-col gap-4">
                  <form role="search" action="/marketplace" className="flex flex-col gap-3 sm:flex-row">
                    <label htmlFor="hero-q" className="sr-only">
                      Search projects for sale
                    </label>
                    <input
                      id="hero-q"
                      name="q"
                      type="search"
                      placeholder="Search by stack or idea, e.g. Next.js, invoicing"
                      className="flex-1 rounded-md border border-bone-muted/40 bg-slate-raised px-4 py-3 text-sm placeholder:text-bone-muted"
                    />
                    <button type="submit" className="btn rounded-md bg-amber px-6 py-3 font-medium text-slate">
                      Browse projects
                    </button>
                  </form>
                  <ul className="flex flex-wrap gap-x-5 gap-y-2 text-xs text-bone-muted">
                    {["A condition report on every listing", "Known blockers shown up front", "Mutual NDA before details"].map((t) => (
                      <li key={t} className="flex items-center gap-1.5">
                        <span aria-hidden="true" className="text-revive">
                          ✓
                        </span>
                        {t}
                      </li>
                    ))}
                  </ul>
                </div>
              }
            />
          </div>
          <div className="mx-auto w-full max-w-sm lg:mx-0 lg:max-w-[360px] lg:justify-self-end">
            <ReportPreview />
          </div>
        </div>
        <RunningPumpkins />
      </section>

      <Suspense fallback={null}>
        <PlatformStats />
      </Suspense>

      <div className="mx-auto mt-24 flex w-full max-w-6xl flex-col gap-24 px-6 pb-24">
        {/* Problem */}
        <section aria-labelledby="problem-heading" className="grid gap-8 rounded-2xl border border-bone-muted/15 bg-slate-raised p-8 md:grid-cols-[1fr_1.4fr] md:p-12">
          <h2 id="problem-heading" className="font-display text-3xl font-semibold leading-tight">
            Most developers have a graveyard.
          </h2>
          <div className="flex flex-col gap-4 text-bone-muted">
            <p>
              Side projects, a startup that didn&apos;t make it, tools you built for a client. Some of them are probably worth something
              to someone. But which ones? And what&apos;s stopping a sale: a key committed three years ago, no license, dependencies five
              versions behind?
            </p>
            <p className="text-bone">
              Graveyard Broker reads the code, not just the file list, and turns what it finds into a decision and a to-do list.
            </p>
          </div>
        </section>

        {/* What we check */}
        <section aria-labelledby="checks-heading" className="flex flex-col gap-8">
          <div className="max-w-2xl">
            <p className="text-sm font-medium uppercase tracking-wide text-amber">The condition report</p>
            <h2 id="checks-heading" className="mt-1 font-display text-3xl font-semibold">
              What a buyer would check, before they ask.
            </h2>
          </div>
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {CHECKS.map((c) => (
              <li key={c.title} className="rounded-lg border border-bone-muted/15 bg-slate-raised p-5">
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-amber/20 bg-amber/10 text-amber"><c.Icon aria-hidden="true" className="h-5 w-5" strokeWidth={1.75} /></span>
                <h3 className="mt-2 font-display text-lg font-semibold">{c.title}</h3>
                <p className="mt-1 text-sm text-bone-muted">{c.body}</p>
              </li>
            ))}
          </ul>
          <p className="text-sm text-bone-muted">
            Then a rule-based verdict and readiness score out of 100, with the fixes ordered by how much they matter.{" "}
            <Link href="/sample" className="text-amber underline">
              See a sample report
            </Link>
            .
          </p>
        </section>

        {/* How it works */}
        <section aria-labelledby="how-heading" className="flex flex-col gap-8">
          <h2 id="how-heading" className="font-display text-3xl font-semibold">
            From dead repo to listing in three steps
          </h2>
          <ol className="grid gap-6 md:grid-cols-3">
            {[
              ["Scan", "Paste a repo, or import several from GitHub. The scan takes seconds for most repos and under a minute for very large ones."],
              ["Fix", "Work through the fix list: rotate the leaked key, add a license, update what's stale. Tick items off as you go."],
              ["List", "An AI-drafted listing built only from scan facts, which you edit. Publish it, and buyers request access under a mutual NDA."],
            ].map(([title, body], i) => (
              <li key={title} className="relative rounded-lg border border-bone-muted/15 bg-slate-raised p-6 pt-10">
                <span aria-hidden="true" className="absolute -top-4 left-6 flex h-8 w-8 items-center justify-center rounded-full bg-amber font-display font-semibold text-slate">
                  {i + 1}
                </span>
                <h3 className="font-display text-xl font-semibold">{title}</h3>
                <p className="mt-2 text-sm text-bone-muted">{body}</p>
              </li>
            ))}
          </ol>
        </section>

        {/* Sellers and buyers */}
        <section aria-labelledby="audiences-heading" className="flex flex-col gap-8">
          <h2 id="audiences-heading" className="sr-only">
            For sellers and buyers
          </h2>
          <div className="grid gap-6 md:grid-cols-2">
            <div className="flex flex-col gap-4 rounded-2xl border border-amber/30 bg-slate-raised p-8">
              <p className="text-sm font-medium uppercase tracking-wide text-amber">Selling</p>
              <h3 className="font-display text-2xl font-semibold">Get a clear answer and a ready listing</h3>
              <ul className="flex flex-col gap-2 text-sm text-bone-muted">
                {[
                  "Know whether to revive, sell or archive, and why",
                  "A fix list ordered by impact, with file and line",
                  "A value range with the factors behind it",
                  "A public listing page, messages, offers and a deal tracker",
                ].map((t) => (
                  <li key={t} className="flex gap-2">
                    <span aria-hidden="true" className="text-amber">
                      →
                    </span>
                    {t}
                  </li>
                ))}
              </ul>
              <a href="#scan" className="btn mt-auto self-start rounded-md bg-amber px-5 py-2.5 font-medium text-slate">
                Scan your first repo free
              </a>
            </div>
            <div className="flex flex-col gap-4 rounded-2xl border border-bone-muted/20 bg-slate-raised p-8">
              <p className="text-sm font-medium uppercase tracking-wide text-bone-muted">Buying</p>
              <h3 className="font-display text-2xl font-semibold">See a project&apos;s real condition first</h3>
              <ul className="flex flex-col gap-2 text-sm text-bone-muted">
                {[
                  "Every listing comes with an automated condition report",
                  "Known blockers are shown, not hidden",
                  "Request access under a mutual NDA and message the seller",
                  "Make structured offers and save searches for alerts",
                ].map((t) => (
                  <li key={t} className="flex gap-2">
                    <span aria-hidden="true" className="text-bone">
                      →
                    </span>
                    {t}
                  </li>
                ))}
              </ul>
              <Link href="/marketplace" className="btn mt-auto self-start rounded-md border border-bone-muted/40 px-5 py-2.5 font-medium hover:border-amber">
                Browse the marketplace
              </Link>
            </div>
          </div>
        </section>

        <Suspense fallback={<CardGridSkeleton count={3} tombstone />}>
          <MarketPreview />
        </Suspense>

        {/* Pricing */}
        <section id="pricing" aria-labelledby="pricing-heading" className="flex scroll-mt-24 flex-col gap-8">
          <div className="max-w-2xl">
            <p className="text-sm font-medium uppercase tracking-wide text-amber">Pricing</p>
            <h2 id="pricing-heading" className="mt-1 font-display text-3xl font-semibold">
              Pay for the analysis, not the sale.
            </h2>
            <p className="mt-2 text-bone-muted">No commission. No subscription.</p>
          </div>
          <ul className="grid gap-4 md:grid-cols-3">
            {[
              { price: "Free", title: "Your first scan", body: "No account needed. The full report, verdict and fix list." },
              { price: "$10", title: "Each scan after that", body: "Buy one at a time. Re-scanning a commit you've already scanned is free." },
              { price: "Free", title: "Listing and selling", body: "Listing pages, buyer messages, offers, the tracker and alerts." },
            ].map((p) => (
              <li key={p.title} className="rounded-lg border border-bone-muted/15 bg-slate-raised p-6">
                <p className="font-display text-4xl font-semibold">{p.price}</p>
                <h3 className="mt-2 font-medium">{p.title}</h3>
                <p className="mt-1 text-sm text-bone-muted">{p.body}</p>
              </li>
            ))}
          </ul>
        </section>

        {/* FAQ */}
        <section aria-labelledby="faq-heading" className="grid gap-8 md:grid-cols-[1fr_2fr]">
          <h2 id="faq-heading" className="font-display text-3xl font-semibold">
            Questions
          </h2>
          <div className="flex flex-col divide-y divide-bone-muted/15 rounded-lg border border-bone-muted/15">
            {FAQ.map((f) => (
              <details key={f.q} className="group p-5 [&_summary::-webkit-details-marker]:hidden">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium">
                  {f.q}
                  <span aria-hidden="true" className="text-amber transition-transform group-open:rotate-45">
                    +
                  </span>
                </summary>
                <p className="mt-3 text-sm text-bone-muted">{f.a}</p>
              </details>
            ))}
          </div>
        </section>

        {/* Final call to action */}
        <section aria-labelledby="cta-heading" className="relative overflow-hidden rounded-t-[5rem] border border-amber/30 bg-slate-raised px-6 py-16 text-center">
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[radial-gradient(50%_60%_at_50%_0%,rgba(255,138,61,0.16),transparent_70%)]" />
          <div className="relative flex flex-col items-center gap-5">
            <PumpkinIcon className="h-14 w-14 text-amber" />
            <h2 id="cta-heading" className="font-display text-3xl font-semibold sm:text-4xl">
              Dig one up.
            </h2>
            <p className="max-w-lg text-bone-muted">Pick the repo you&apos;ve been meaning to do something about. The first scan is free.</p>
            <div className="flex flex-wrap justify-center gap-3">
              <a href="#scan" className="btn rounded-md bg-amber px-6 py-3 font-medium text-slate">
                Scan a repo
              </a>
              <Link href="/import" className="btn rounded-md border border-bone-muted/40 px-6 py-3 font-medium hover:border-amber">
                Import from GitHub
              </Link>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}

async function Allowance() {
  const [user, visitorId, ipHash] = await Promise.all([getCurrentUser(), readVisitorId(), clientIpHash()]);
  const free = await freeScanAvailable({ userId: user?.id ?? null, visitorId, ipHash });
  if (free) {
    return (
      <span>
        <span className="font-medium text-bone">Your first scan is free.</span> No account needed.
      </span>
    );
  }
  if (user) {
    return (
      <span>
        {user.credits} {user.credits === 1 ? "scan" : "scans"} left.{" "}
        <Link href="/credits" className="text-amber underline">
          Buy more
        </Link>{" "}
        · re-scanning an unchanged repo is free.
      </span>
    );
  }
  return (
    <span>
      You&apos;ve used your free scan.{" "}
      <Link href="/sign-up?next=/credits" className="text-amber underline">
        Create an account
      </Link>{" "}
      to buy more ($10 each). Re-scanning an unchanged repo is free.
    </span>
  );
}

async function WelcomeBanner({ searchParams }: Pick<PageProps<"/">, "searchParams">) {
  const sp = await searchParams;
  if (sp.welcome !== "seller") return null;
  return (
    <p role="status" className="rounded-lg border border-amber/30 bg-amber/5 p-4 text-sm">
      <span className="font-medium">You&apos;re set up to sell.</span> Paste a public repo below. The scan shows what blocks a sale,
      then you can draft and publish a listing. Have several?{" "}
      <Link href="/import" className="text-amber underline">
        Import them from GitHub
      </Link>
      .
    </p>
  );
}
