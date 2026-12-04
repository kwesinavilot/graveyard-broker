import { Lock, OctagonAlert } from "lucide-react";
import Link from "next/link";
import { categoryLabel } from "@/lib/categories";
import { relativeDays } from "@/lib/format";
import { marketplace } from "@/lib/marketplace";

// "Top picks" carousel (pattern from Acquire.com): the latest published
// listings, teaser fields only, in a swipeable row with category header bands.
// Renders nothing until there are listings, and fails quietly if the DB is down.

const BAND: Record<string, string> = {
  "saas-web": "bg-amber/20 text-amber",
  mobile: "bg-revive/20 text-revive",
  game: "bg-red-400/20 text-red-200",
  "ai-agent": "bg-sky-400/20 text-sky-200",
  "api-backend": "bg-violet-400/20 text-violet-200",
};

export async function MarketPreview() {
  let items: Awaited<ReturnType<typeof marketplace>>["items"] = [];
  let total = 0;
  try {
    const res = await marketplace({}, false);
    items = res.items.slice(0, 8);
    total = res.total;
  } catch {
    return null;
  }
  if (items.length === 0) return null;

  return (
    <section aria-labelledby="market-heading" className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-medium uppercase tracking-wide text-amber">On the marketplace now</p>
          <h2 id="market-heading" className="mt-1 font-display text-3xl font-semibold">
            Top picks
          </h2>
          <p className="mt-1 text-sm text-bone-muted">The latest projects listed, each with a condition report.</p>
        </div>
      </div>
      {/* Keyboard users can focus the row and scroll it with the arrow keys. */}
      <ul
        tabIndex={0}
        aria-label="Recently listed projects"
        className="-mx-6 flex snap-x snap-mandatory gap-5 overflow-x-auto scroll-smooth px-6 pb-4 [scrollbar-width:thin]"
      >
        {items.map((item) => (
          <li key={item.slug} className="w-72 shrink-0 snap-start">
            <Link
              href={`/l/${item.slug}`}
              className="lift flex h-full flex-col overflow-hidden rounded-xl border border-bone-muted/20 bg-slate-raised hover:border-amber"
            >
              <span className={`px-4 py-2 text-[11px] font-medium uppercase tracking-wide ${BAND[item.category] ?? "bg-bone/10 text-bone"}`}>
                {categoryLabel(item.category)}
              </span>
              <span className="flex flex-1 flex-col gap-2 p-4">
                <span className="font-display text-lg font-semibold leading-snug">{item.title}</span>
                {item.stack.length > 0 && <span className="text-xs text-bone-muted">{item.stack.join(" · ")}</span>}
                <span className="mt-1 text-sm">
                  Readiness <span className="font-mono">{item.score}/100</span>
                  {item.blockers > 0 && <span className="ml-2 text-xs text-red-300"><OctagonAlert aria-hidden="true" className="mr-1 inline h-3.5 w-3.5 -translate-y-px" />{item.blockers} to fix</span>}
                </span>
                <span className="text-xs italic text-bone-muted">Last commit {relativeDays(item.daysSinceLastPush)}</span>
                <span className="mt-auto border-t border-bone-muted/15 pt-3 text-xs">
                  <span className="block text-bone-muted">Asking price</span>
                  <span className="text-amber">
                    <Lock aria-hidden="true" className="mr-1 inline h-3.5 w-3.5 -translate-y-px" />Sign up to see it
                  </span>
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
      <Link href="/marketplace" className="btn self-center rounded-md border border-bone-muted/40 px-6 py-2.5 text-sm font-medium hover:border-amber">
        {`See all ${total} ${total === 1 ? "listing" : "listings"}`}
      </Link>
    </section>
  );
}
