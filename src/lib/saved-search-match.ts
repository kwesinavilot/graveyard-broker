// Pure matching for saved-search alerts (v0.7.0). Same rules as the
// marketplace search: text matches title or stack, case-insensitive.

export interface SearchCriteria {
  q: string;
  category: string | null;
  verdict: string | null;
}

export interface ListingFacts {
  title: string;
  stack: string;
  category: string;
  verdict: string;
}

export function matchesSearch(s: SearchCriteria, l: ListingFacts): boolean {
  if (s.category && s.category !== l.category) return false;
  if (s.verdict && s.verdict !== l.verdict) return false;
  const q = s.q.trim().toLowerCase();
  if (q && !`${l.title}\n${l.stack}`.toLowerCase().includes(q)) return false;
  return true;
}

export function describeSearch(s: SearchCriteria, categoryLabel: (id: string) => string): string {
  const parts = [s.q ? `“${s.q}”` : null, s.category ? categoryLabel(s.category) : null, s.verdict ? `${s.verdict[0].toUpperCase()}${s.verdict.slice(1)} verdict` : null].filter(Boolean);
  return parts.length ? parts.join(" · ") : "All new listings";
}
