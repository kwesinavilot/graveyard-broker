// Pure matching for saved-search alerts (v0.7.0). Same rules as the
// marketplace search: text matches title or stack, case-insensitive.

// Verdict filters were removed in 0.10.0 (buyers don't see verdicts); a
// verdict stored on an older saved search is ignored.
export interface SearchCriteria {
  q: string;
  category: string | null;
}

export interface ListingFacts {
  title: string;
  stack: string;
  category: string;
}

export function matchesSearch(s: SearchCriteria, l: ListingFacts): boolean {
  if (s.category && s.category !== l.category) return false;
  const q = s.q.trim().toLowerCase();
  if (q && !`${l.title}\n${l.stack}`.toLowerCase().includes(q)) return false;
  return true;
}

export function describeSearch(s: SearchCriteria, categoryLabel: (id: string) => string): string {
  const parts = [s.q ? `“${s.q}”` : null, s.category ? categoryLabel(s.category) : null].filter(Boolean);
  return parts.length ? parts.join(" · ") : "All new listings";
}
