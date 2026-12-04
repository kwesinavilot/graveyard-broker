import { eq, isNotNull, and } from "drizzle-orm";
import { SubmitButton } from "@/components/submit-button";
import { ReportSkeleton, Reveal } from "@/components/skeleton";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ReportView } from "@/components/report-view";
import { db } from "@/db";
import { findings } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth/session";
import { listingForScan } from "@/lib/listings";
import { readVisitorId } from "@/lib/request";
import { getScanForViewer } from "@/lib/scan-service";
import { createListingAction, toggleFixAction } from "./actions";

export const metadata: Metadata = { title: "Report · Graveyard Broker", robots: { index: false } };

export default function ScanPage({ params, searchParams }: PageProps<"/scans/[id]">) {
  return (
    <main className="mx-auto w-full max-w-4xl flex-1 px-6 py-10">
      <Reveal label="Loading the report" fallback={<ReportSkeleton />}>
        <Report params={params} searchParams={searchParams} />
      </Reveal>
    </main>
  );
}

async function Report({ params, searchParams }: Pick<PageProps<"/scans/[id]">, "params" | "searchParams">) {
  const { id } = await params;
  const sp = await searchParams;
  const [user, visitorId] = await Promise.all([getCurrentUser(), readVisitorId()]);
  const scan = await getScanForViewer(id, user?.id ?? null, visitorId);
  if (!scan) notFound();

  const listing = user ? await listingForScan(user.id, id) : null;
  const resolvedRows = user
    ? await db
        .select({ key: findings.findingKey })
        .from(findings)
        .where(and(eq(findings.scanId, id), isNotNull(findings.resolvedAt)))
    : [];
  const resolved = new Set(resolvedRows.map((r) => r.key));
  const isOwner = Boolean(user && (scan.userId === user.id || scan.visitorId === visitorId));

  const actions = user ? (
    listing ? (
      <Link href={`/listings/${listing.id}/edit`} className="rounded-md bg-amber px-5 py-2.5 font-medium text-slate">
        Open the listing editor
      </Link>
    ) : (
      <form action={createListingAction.bind(null, id)}>
        <SubmitButton pendingLabel="Writing the draft…" className="rounded-md bg-amber px-5 py-2.5 font-medium text-slate">
          Draft a listing
        </SubmitButton>
      </form>
    )
  ) : (
    <Link href={`/sign-up?next=${encodeURIComponent(`/scans/${id}`)}`} className="rounded-md bg-amber px-5 py-2.5 font-medium text-slate">
      Create an account to list this repo
    </Link>
  );

  return (
    <>
      {sp.error === "listing" && (
        <p role="alert" className="mb-6 rounded border border-amber/40 bg-amber/10 p-3 text-sm">
          The listing could not be created. Try again.
        </p>
      )}
      <ReportView
        stored={scan.stored}
        fromCache={scan.fromCache}
        explanations={listing?.explanations ?? {}}
        verdictReason={listing?.verdictReason}
        resolved={resolved}
        actions={actions}
        renderFixControl={
          user && isOwner
            ? (f) => (
                <form action={toggleFixAction.bind(null, id, f.id)}>
                  <SubmitButton className="rounded border border-bone-muted/30 px-2 py-1 text-xs hover:border-amber" aria-pressed={resolved.has(f.id)}>
                    {resolved.has(f.id) ? "Fixed ✓" : "Mark fixed"}
                    <span className="sr-only">: {f.title}</span>
                  </SubmitButton>
                </form>
              )
            : undefined
        }
      />
      {resolved.size > 0 && (
        <p className="mt-6 text-sm text-bone-muted">
          Ticked fixes are your own notes. Re-scan the repo after pushing them to update the score.
        </p>
      )}
    </>
  );
}
