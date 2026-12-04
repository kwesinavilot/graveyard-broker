import Link from "next/link";
import { VerdictBadge } from "@/components/verdict-badge";
import { categoryLabel } from "@/lib/categories";
import { relativeDays } from "@/lib/format";
import { marketplace } from "@/lib/marketplace";

// Latest published listings, teaser fields only (same as signed-out marketplace).
// Renders nothing until there are listings, and fails quietly if the DB is down.
export async function MarketPreview() {
  let items: Awaited<ReturnType<typeof marketplace>>["items"] = [];
  let total = 0;
  try {
    const res = await marketplace({}, false);
    items = res.items.slice(0, 3);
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
            Recently listed
          </h2>
        </div>
        <Link href="/marketplace" className="text-sm text-amber underline">
          Browse all {total} {total === 1 ? "listing" : "listings"} →
        </Link>
      </div>
      <ul className="grid gap-6 sm:grid-cols-3">
        {items.map((item) => (
          <li key={item.slug}>
            <Link
              href={`/l/${item.slug}`}
              className="lift flex h-full flex-col items-center gap-2 rounded-t-[3.5rem] border border-bone-muted/25 bg-slate-raised px-5 pb-5 pt-7 text-center hover:border-amber"
            >
              <span className="text-[11px] uppercase tracking-wide text-amber">{categoryLabel(item.category)}</span>
              <span className="font-display text-lg font-semibold">{item.title}</span>
              <span className="text-xs italic text-bone-muted">Last commit {relativeDays(item.daysSinceLastPush)}</span>
              <span className="mt-1 flex items-center gap-2">
                <VerdictBadge verdict={item.verdict} />
                <span className="font-mono text-sm">{item.score}/100</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
