import "server-only";
import { and, asc, count, desc, eq, ilike, isNotNull, isNull, or, type SQL } from "drizzle-orm";
import { db } from "@/db";
import { listings, repos, scans, users } from "@/db/schema";
import { isCategoryId, type CategoryId } from "@/lib/categories";
import type { StoredScan } from "@/lib/scan-service";
import type { Verdict } from "@/lib/scanner/types";

// Public marketplace of published listings. Anyone can browse; signed-out
// visitors get a teaser. Hidden fields are never selected into the teaser
// shape, so they can't leak through the page HTML or the RSC payload.

export const MARKET_PAGE_SIZE = 24;
export const MARKET_SORTS = ["newest", "score", "price-low", "price-high"] as const;
export type MarketSort = (typeof MARKET_SORTS)[number];
const VERDICTS: Verdict[] = ["revive", "sell", "archive"];

export interface MarketQuery {
  q?: string;
  verdict?: string;
  category?: string;
  sort?: string;
  page?: string;
}

/** What everyone sees. */
export interface MarketTeaser {
  slug: string;
  title: string;
  category: string;
  stack: string[];
  verdict: Verdict;
  score: number;
  daysSinceLastPush: number;
  blockers: number;
  publishedAt: Date;
}

/** Extra fields for signed-in members. */
export interface MarketCard extends MarketTeaser {
  repo: string;
  sellerName: string;
  summary: string;
  priceLow: number;
  priceHigh: number;
  stars: number;
}

export interface MarketResult<T> {
  items: T[];
  total: number;
  page: number;
  pages: number;
  sort: MarketSort;
  verdict: Verdict | null;
  category: CategoryId | null;
  q: string;
}

function escapeLike(s: string): string {
  return s.replace(/[\\%_]/g, (c) => `\\${c}`);
}

export function parseMarketQuery(raw: MarketQuery, signedIn: boolean) {
  const q = (raw.q ?? "").trim().slice(0, 80);
  const verdict = VERDICTS.includes(raw.verdict as Verdict) ? (raw.verdict as Verdict) : null;
  const category = isCategoryId(raw.category) ? raw.category : null;
  let sort: MarketSort = MARKET_SORTS.includes(raw.sort as MarketSort) ? (raw.sort as MarketSort) : "newest";
  // Prices are members-only, so sorting by price is too.
  if (!signedIn && sort.startsWith("price")) sort = "newest";
  const page = Math.max(1, Math.min(1000, Number.parseInt(raw.page ?? "1", 10) || 1));
  return { q, verdict, category, sort, page };
}

export async function marketplace(raw: MarketQuery, signedIn: boolean): Promise<MarketResult<MarketTeaser | MarketCard>> {
  const { q, verdict, category, sort, page } = parseMarketQuery(raw, signedIn);

  const conds: SQL[] = [isNotNull(listings.publishedAt), isNull(listings.takenDownAt)];
  if (verdict) conds.push(eq(scans.verdict, verdict));
  if (category) conds.push(eq(listings.category, category));
  if (q) {
    // Search only fields every visitor can already see.
    const like = `%${escapeLike(q)}%`;
    conds.push(or(ilike(listings.title, like), ilike(listings.stack, like))!);
  }
  const where = and(...conds);
  const order =
    sort === "score"
      ? [desc(scans.score), desc(listings.publishedAt)]
      : sort === "price-low"
        ? [asc(listings.priceLow), desc(listings.publishedAt)]
        : sort === "price-high"
          ? [desc(listings.priceHigh), desc(listings.publishedAt)]
          : [desc(listings.publishedAt)];

  const [{ n }] = await db
    .select({ n: count() })
    .from(listings)
    .innerJoin(scans, eq(scans.id, listings.scanId))
    .where(where);
  const total = Number(n);
  const pages = Math.max(1, Math.ceil(total / MARKET_PAGE_SIZE));
  const current = Math.min(page, pages);

  const rows = await db
    .select({
      slug: listings.slug,
      title: listings.title,
      category: listings.category,
      summary: listings.summary,
      priceLow: listings.priceLow,
      priceHigh: listings.priceHigh,
      publishedAt: listings.publishedAt,
      verdict: scans.verdict,
      score: scans.score,
      reportJson: scans.reportJson,
      repo: repos.fullName,
      sellerName: users.name,
    })
    .from(listings)
    .innerJoin(scans, eq(scans.id, listings.scanId))
    .innerJoin(repos, eq(repos.id, scans.repoId))
    .innerJoin(users, eq(users.id, listings.ownerId))
    .where(where)
    .orderBy(...order)
    .limit(MARKET_PAGE_SIZE)
    .offset((current - 1) * MARKET_PAGE_SIZE);

  const items = rows.map((r) => {
    const { report } = r.reportJson as StoredScan;
    const teaser: MarketTeaser = {
      slug: r.slug,
      title: r.title,
      category: r.category,
      stack: report.stack.slice(0, 4),
      verdict: r.verdict,
      score: r.score,
      daysSinceLastPush: report.hygiene.daysSinceLastPush,
      blockers: report.findings.filter((f) => f.severity === "blocker").length,
      publishedAt: r.publishedAt!,
    };
    if (!signedIn) return teaser;
    const card: MarketCard = {
      ...teaser,
      repo: report.repo.fullName,
      sellerName: r.sellerName,
      summary: r.summary.slice(0, 220),
      priceLow: r.priceLow,
      priceHigh: r.priceHigh,
      stars: report.repo.stars,
    };
    return card;
  });

  return { items, total, page: current, pages, sort, verdict, category, q };
}

export function isCard(x: MarketTeaser | MarketCard): x is MarketCard {
  return "priceLow" in x;
}
