"use client";

import { useMemo, useState } from "react";
import { CATEGORIES } from "@/lib/categories";

// Search + multi-select chips with a live "N selected" count (DataVendor-style).
export function CategoryPicker({ initial }: { initial: string[] }) {
  const [selected, setSelected] = useState<Set<string>>(new Set(initial));
  const [query, setQuery] = useState("");
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? CATEGORIES.filter((c) => `${c.label} ${c.hint}`.toLowerCase().includes(q)) : CATEGORIES;
  }, [query]);

  function toggle(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <label htmlFor="category-search" className="sr-only">
          Search categories
        </label>
        <input
          id="category-search"
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search"
          className="flex-1 rounded-md border border-bone-muted/40 bg-slate-raised px-4 py-2.5 text-sm"
        />
        <p aria-live="polite" className="text-sm text-bone-muted">
          {selected.size} selected
        </p>
      </div>
      {/* Every option stays in the form (hidden when filtered out) so search never drops a choice. */}
      <div className="grid gap-3 sm:grid-cols-2">
        {CATEGORIES.map((c) => {
          const visible = shown.some((s) => s.id === c.id);
          const on = selected.has(c.id);
          return (
            <label
              key={c.id}
              hidden={!visible}
              className={`flex cursor-pointer items-start gap-3 rounded-lg border p-4 transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-amber ${
                on ? "border-amber bg-amber/10" : "border-bone-muted/25 bg-slate-raised hover:border-bone-muted/50"
              }`}
            >
              <input type="checkbox" name="category" value={c.id} checked={on} onChange={() => toggle(c.id)} className="mt-1 accent-[var(--amber)]" />
              <span>
                <span className="block font-medium">{c.label}</span>
                <span className="block text-xs text-bone-muted">{c.hint}</span>
              </span>
            </label>
          );
        })}
      </div>
      {shown.length === 0 && <p className="text-sm text-bone-muted">No category matches “{query}”. Choose “Something else”.</p>}
    </div>
  );
}
