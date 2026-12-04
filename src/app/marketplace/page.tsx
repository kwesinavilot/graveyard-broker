import type { Metadata } from "next";
import Link from "next/link";
import { CardGridSkeleton, Reveal } from "@/components/skeleton";
import { PendingLink } from "@/components/nav-link";
import { VerdictBadge } from "@/components/verdict-badge";
import { getCurrentUser } from "@/lib/auth/session";
import { range, relativeDays } from "@/lib/format";
import { CATEGORIES, categoryLabel } from "@/lib/categories";
import { SubmitButton } from "@/components/submit-button";
import { isCard, marketplace, type MarketQuery } from "@/lib/marketplace";
import { saveSearchAction } from "./actions";

export const metadata: Metadata = {
  title: "Marketplace · Graveyard Broker",
  description: "Abandoned software projects for sale, each with an honest condition report.",
};

export default function MarketplacePage({ searchParams }: PageProps<"/marketplace">) {
  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-6 py-10">
      <header className="flex flex-col gap-2">
        <h1 className="font-display text-4xl font-semibold">Marketplace</h1>
        <p className="max-w-2xl text-bone-muted">
          Projects their owners are ready to let go of. Every listing comes with a scan of the code: secrets, license,
          dependencies, docs and tests.
        </p>
      </header>
      <Reveal label="Loading listings" fallback={<div className="mt-8"><CardGridSkeleton count={6} tombstone /></div>}>
        <Market searchParams={searchParams} />
      </Reveal>
    </main>
  );
}

function str(v: string | string[] | undefined): string | undefined {
  return typeof v === "string" ? v : undefined;
}

async function Market({ searchParams }: Pick<PageProps<"/marketplace">, "searchParams">) {
  const sp = await searchParams;
  const user = await getCurrentUser();
  const query: MarketQuery = { q: str(sp.q), verdict: str(sp.verdict), category: str(sp.category), sort: str(sp.sort), page: str(sp.page) };
  const res = await marketplace(query, Boolean(user));
  const input = "rounded-md border border-bone-muted/40 bg-slate-raised px-3 py-2 text-sm";
  const pageHref = (p: number) => {
    const params = new URLSearchParams();
    if (res.q) params.set("q", res.q);
    if (res.verdict) params.set("verdict", res.verdict);
    if (res.category) params.set("category", res.category);
    if (res.sort !== "newest") params.set("sort", res.sort);
    if (p > 1) params.set("page", String(p));
    const s = params.toString();
    return `/marketplace${s ? `?${s}` : ""}`;
  };

  return (
    <div className="mt-8 flex flex-col gap-8">
      {!user && (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-amber/30 bg-amber/5 p-4 text-sm">
          <p>
            <span className="font-medium">You&apos;re seeing a preview.</span> Create a free account to see asking prices, the repo,
            the seller, the full condition report, and to message sellers.
          </p>
          <div className="flex gap-3">
            <Link href="/sign-up?next=/marketplace" className="btn rounded-md bg-amber px-4 py-2 font-medium text-slate">
              Create an account
            </Link>
            <Link href="/sign-in?next=/marketplace" className="btn rounded-md border border-bone-muted/30 px-4 py-2">
              Sign in
            </Link>
          </div>
        </div>
      )}

      {/* Plain GET form: works without JavaScript and keeps filters in the URL. */}
      <form role="search" action="/marketplace" className="flex flex-wrap items-end gap-3">
        <div className="flex flex-1 flex-col gap-1">
          <label htmlFor="q" className="text-sm">
            Search titles and stacks
          </label>
          <input id="q" name="q" type="search" defaultValue={res.q} placeholder="e.g. Next.js, invoicing, Django" className={input} />
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor="category" className="text-sm">
            Category
          </label>
          <select id="category" name="category" defaultValue={res.category ?? ""} className={input}>
            <option value="">All</option>
            {CATEGORIES.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor="verdict" className="text-sm">
            Verdict
          </label>
          <select id="verdict" name="verdict" defaultValue={res.verdict ?? ""} className={input}>
            <option value="">Any</option>
            <option value="sell">Sell</option>
            <option value="revive">Revive</option>
            <option value="archive">Archive</option>
          </select>
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor="sort" className="text-sm">
            Sort
          </label>
          <select id="sort" name="sort" defaultValue={res.sort} className={input}>
            <option value="newest">Newest</option>
            <option value="score">Readiness score</option>
            {user && <option value="price-low">Price: low to high</option>}
            {user && <option value="price-high">Price: high to low</option>}
          </select>
        </div>
        <button type="submit" className="btn rounded-md bg-amber px-5 py-2 text-sm font-medium text-slate">
          Apply
        </button>
      </form>

      {typeof sp.notice === "string" && (
        <p role="status" className="rounded border border-amber/40 bg-amber/10 p-3 text-sm">
          {sp.notice.slice(0, 200)}
        </p>
      )}
      {user && (
        <form action={saveSearchAction.bind(null, { q: res.q, category: res.category ?? "", verdict: res.verdict ?? "" })} className="-mt-4">
          <SubmitButton pendingLabel="Saving…" className="text-sm text-amber underline">
            <span aria-hidden="true">🔔 </span>Email me when new projects match {res.q || res.category || res.verdict ? "this search" : "(all new listings)"}
          </SubmitButton>
        </form>
      )}
      <p className="text-sm text-bone-muted" aria-live="polite">
        {res.total === 0 ? "No listings match." : `${res.total} ${res.total === 1 ? "listing" : "listings"}`}
        {(res.q || res.verdict || res.category) && (
          <>
            {" · "}
            <Link href="/marketplace" className="text-amber underline">
              Clear filters
            </Link>
          </>
        )}
      </p>

      {res.total === 0 ? (
        <div className="rounded-lg border border-bone-muted/15 bg-slate-raised p-10 text-center">
          <p className="font-display text-xl">The graveyard is quiet.</p>
          <p className="mt-2 text-sm text-bone-muted">
            {res.q || res.verdict || res.category ? "Try a broader search." : "No projects are listed yet."}{" "}
            <Link href="/" className="text-amber underline">
              Scan and list one of yours
            </Link>
            .
          </p>
        </div>
      ) : (
        <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {res.items.map((item) => {
            const member = isCard(item);
            return (
              <li key={item.slug}>
                <PendingLink
                  href={member ? `/l/${item.slug}` : `/sign-up?next=${encodeURIComponent(`/l/${item.slug}`)}`}
                  className="lift relative flex h-full flex-col gap-3 overflow-hidden rounded-t-[4rem] border border-bone-muted/25 bg-slate-raised px-5 pb-6 pt-8 text-center hover:border-amber"
                >
                  <span aria-hidden="true" className="text-2xl">
                    ✝
                  </span>
                  <span className="text-[11px] uppercase tracking-wide text-amber">{categoryLabel(item.category)}</span>
                  <span className="font-display text-lg font-semibold">{item.title}</span>
                  {member ? (
                    <span className="truncate font-mono text-[11px] text-bone-muted">{item.repo}</span>
                  ) : (
                    <span aria-hidden="true" className="gated font-mono text-[11px] text-bone-muted">
                      owner/hidden-repo
                    </span>
                  )}
                  <span className="text-xs italic text-bone-muted">Last commit {relativeDays(item.daysSinceLastPush)}</span>
                  <span className="flex flex-wrap items-center justify-center gap-2">
                    <VerdictBadge verdict={item.verdict} />
                    <span className="text-sm">
                      Readiness <span className="font-mono">{item.score}/100</span>
                    </span>
                  </span>
                  {item.stack.length > 0 && (
                    <span className="flex flex-wrap justify-center gap-1.5">
                      {item.stack.map((s) => (
                        <span key={s} className="rounded border border-bone-muted/25 px-1.5 py-0.5 text-[11px] text-bone-muted">
                          {s}
                        </span>
                      ))}
                    </span>
                  )}
                  {item.blockers > 0 && (
                    <span className="text-xs text-red-300">
                      <span aria-hidden="true">⛔ </span>
                      {item.blockers} {item.blockers === 1 ? "blocker" : "blockers"} to fix
                    </span>
                  )}
                  <span className="mt-auto border-t border-bone-muted/15 pt-3">
                    {member ? (
                      <>
                        <span className="block text-sm text-bone-muted">{item.summary}</span>
                        <span className="mt-2 block font-display text-lg">{range(item.priceLow, item.priceHigh)}</span>
                        <span className="block text-xs text-bone-muted">
                          by {item.sellerName} · {item.stars} stars
                        </span>
                      </>
                    ) : (
                      <>
                        <span aria-hidden="true" className="gated block font-display text-lg">
                          $0,000 to $0,000
                        </span>
                        <span className="mt-1 block text-xs text-amber">
                          <span aria-hidden="true">🔒 </span>Sign up to see the price and details
                        </span>
                      </>
                    )}
                  </span>
                </PendingLink>
              </li>
            );
          })}
        </ul>
      )}

      {res.pages > 1 && (
        <nav aria-label="Pages" className="flex items-center justify-center gap-4 text-sm">
          {res.page > 1 ? (
            <Link href={pageHref(res.page - 1)} className="rounded border border-bone-muted/30 px-3 py-1.5 hover:border-amber">
              ← Newer
            </Link>
          ) : (
            <span className="px-3 py-1.5 text-bone-muted/50">← Newer</span>
          )}
          <span className="text-bone-muted">
            Page {res.page} of {res.pages}
          </span>
          {res.page < res.pages ? (
            <Link href={pageHref(res.page + 1)} className="rounded border border-bone-muted/30 px-3 py-1.5 hover:border-amber">
              Older →
            </Link>
          ) : (
            <span className="px-3 py-1.5 text-bone-muted/50">Older →</span>
          )}
        </nav>
      )}
    </div>
  );
}
