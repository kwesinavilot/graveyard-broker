import Link from "next/link";
import { Suspense } from "react";
import { getCurrentUser } from "@/lib/auth/session";
import { clientIpHash, readVisitorId } from "@/lib/request";
import { freeScanAvailable } from "@/lib/scan-service";
import { ScanForm } from "./scan-form";

export default function Home({ searchParams }: PageProps<"/">) {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-12 px-6 py-16">
      <Suspense fallback={null}>
        <WelcomeBanner searchParams={searchParams} />
      </Suspense>
      <section className="flex flex-col gap-6">
        <h1 className="font-display text-4xl font-semibold leading-tight sm:text-5xl">
          Should that old repo be revived, sold or archived?
        </h1>
        <p className="max-w-2xl text-lg text-bone-muted">
          Paste a public GitHub repo. Graveyard Broker reads the code, finds what blocks a sale (leaked keys, a
          missing license, stale dependencies), gives a verdict and drafts a listing you can publish.
        </p>
        <ScanForm />
        <div className="flex flex-wrap items-center gap-4 text-sm text-bone-muted">
          <Suspense fallback={<span aria-hidden="true" className="skeleton inline-block h-4 w-64 rounded" />}>
            <Allowance />
          </Suspense>
          <Link href="/sample" className="text-amber underline">
            See a sample report
          </Link>
          <Link href="/marketplace" className="text-amber underline">
            Browse the marketplace
          </Link>
        </div>
      </section>

      <section aria-labelledby="how" className="grid gap-6 sm:grid-cols-3">
        <h2 id="how" className="sr-only">
          How it works
        </h2>
        {[
          ["1. Scan", "Secrets, license, dependencies, docs, tests and activity. Every finding links to the file and line."],
          ["2. Decide", "A rule-based verdict with a readiness score, a value range and the fixes that matter most."],
          ["3. List", "An editable listing, a public page, and in-app messages with buyers tracked on a board."],
        ].map(([title, body]) => (
          <div key={title} className="rounded-lg border border-bone-muted/15 bg-slate-raised p-5">
            <h3 className="font-display text-lg font-semibold">{title}</h3>
            <p className="mt-2 text-sm text-bone-muted">{body}</p>
          </div>
        ))}
      </section>
    </main>
  );
}

async function Allowance() {
  const [user, visitorId, ipHash] = await Promise.all([getCurrentUser(), readVisitorId(), clientIpHash()]);
  const free = await freeScanAvailable({ userId: user?.id ?? null, visitorId, ipHash });
  if (free) return <span>Your first scan is free. No account needed.</span>;
  if (user) {
    return (
      <span>
        {user.credits} {user.credits === 1 ? "scan" : "scans"} left.{" "}
        <Link href="/credits" className="text-amber underline">
          Buy more
        </Link>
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
