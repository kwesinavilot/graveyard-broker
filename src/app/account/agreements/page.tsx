import type { Metadata } from "next";
import Link from "next/link";
import { ListSkeleton, Reveal } from "@/components/skeleton";
import { AGREEMENT_IDS, AGREEMENTS, currentVersion, listAcceptances } from "@/lib/agreements";
import { requireUser } from "@/lib/auth/session";
import { shortDate } from "@/lib/format";

export const metadata: Metadata = { title: "Agreements · Graveyard Broker", robots: { index: false } };

export default function AgreementsPage() {
  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-6 py-10">
      <Link href="/account" className="text-sm text-bone-muted hover:text-amber">
        ← Account
      </Link>
      <h1 className="mt-2 font-display text-3xl font-semibold">Agreements</h1>
      <Reveal label="Loading agreements" fallback={<div className="mt-6"><ListSkeleton rows={4} /></div>}>
        <List />
      </Reveal>
    </main>
  );
}

async function List() {
  const user = await requireUser("/account/agreements");
  const accepted = await listAcceptances(user.id);
  const acceptable = AGREEMENT_IDS.filter((id) => AGREEMENTS[id].acceptable);
  return (
    <div className="mt-6 flex flex-col gap-8">
      <section aria-labelledby="accepted-heading">
        <h2 id="accepted-heading" className="font-display text-xl font-semibold">
          Accepted agreements
        </h2>
        {accepted.length === 0 ? (
          <p className="mt-2 text-sm text-bone-muted">You haven&apos;t accepted any agreements yet. You&apos;re asked when you first need one.</p>
        ) : (
          <ul className="mt-3 flex flex-col divide-y divide-bone-muted/10 rounded-lg border border-bone-muted/15">
            {accepted.map((a) => (
              <li key={`${a.doc}-${a.version}`} className="flex flex-wrap items-center gap-x-4 gap-y-1 p-4 text-sm">
                <span className="flex-1">
                  <Link href={`/legal/${a.doc}?v=${a.version}`} className="font-medium hover:text-amber">
                    {a.title}
                  </Link>
                  <span className="block text-xs text-bone-muted">
                    Accepted {shortDate(a.acceptedAt)} by {user.name} · version <span className="font-mono">{a.version}</span>
                    {a.effective && <> · effective {shortDate(a.effective)}</>}
                    {!a.current && <span className="text-amber"> · a newer version exists</span>}
                  </span>
                </span>
                <a href={`/legal/${a.doc}/download?v=${a.version}`} className="text-xs text-amber underline">
                  Download
                </a>
              </li>
            ))}
          </ul>
        )}
      </section>
      <section aria-labelledby="all-heading">
        <h2 id="all-heading" className="font-display text-xl font-semibold">
          All documents
        </h2>
        <ul className="mt-3 flex flex-col gap-2 text-sm">
          {[...acceptable, "privacy-policy" as const].map((id) => (
            <li key={id}>
              <Link href={`/legal/${id}`} className="text-amber underline">
                {AGREEMENTS[id].title}
              </Link>{" "}
              <span className="text-bone-muted">
                · {AGREEMENTS[id].summary} Current version <span className="font-mono">{currentVersion(id).version}</span>.
              </span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
