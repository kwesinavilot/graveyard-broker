"use client";

import { useActionState } from "react";
import { CATEGORIES } from "@/lib/categories";
import type { EditState } from "./actions";

interface Fields {
  title: string;
  summary: string;
  included: string;
  stack: string;
  blockersNote: string;
  category: string;
  priceLow: number;
  priceHigh: number;
}

export function ListingForm({
  action,
  initial,
  suggested,
}: {
  action: (prev: EditState, form: FormData) => Promise<EditState>;
  initial: Fields;
  suggested: { low: number; high: number };
}) {
  const [state, formAction, pending] = useActionState(action, {});
  const err = state.fieldErrors ?? {};
  const input = "w-full rounded-md border border-bone-muted/40 bg-slate px-3 py-2 text-sm";
  const field = (name: keyof Fields, label: string, hint?: string, rows?: number) => (
    <div className="flex flex-col gap-1">
      <label htmlFor={name} className="text-sm font-medium">
        {label}
      </label>
      {hint && (
        <p id={`${name}-hint`} className="text-xs text-bone-muted">
          {hint}
        </p>
      )}
      {rows ? (
        <textarea id={name} name={name} rows={rows} defaultValue={String(initial[name])} className={input} aria-describedby={hint ? `${name}-hint` : undefined} aria-invalid={Boolean(err[name]) || undefined} />
      ) : (
        <input id={name} name={name} defaultValue={String(initial[name])} className={input} aria-describedby={hint ? `${name}-hint` : undefined} aria-invalid={Boolean(err[name]) || undefined} />
      )}
      {err[name] && <p className="text-xs text-amber">{err[name]}</p>}
    </div>
  );

  return (
    <form action={formAction} className="flex flex-col gap-5">
      {field("title", "Title", "Up to 90 characters.")}
      {field("summary", "Summary", "One paragraph. Facts from the scan only.", 5)}
      {field("included", "What the buyer gets", "One item per line.", 5)}
      <div className="flex flex-col gap-1">
        <label htmlFor="category" className="text-sm font-medium">
          Category
        </label>
        <p id="category-hint" className="text-xs text-bone-muted">
          Suggested by the scan. Buyers filter the marketplace by it.
        </p>
        <select id="category" name="category" defaultValue={initial.category} aria-describedby="category-hint" className={input}>
          {CATEGORIES.map((c) => (
            <option key={c.id} value={c.id}>
              {c.label}
            </option>
          ))}
        </select>
        {err.category && <p className="text-xs text-amber">{err.category}</p>}
      </div>
      {field("stack", "Stack")}
      {field("blockersNote", "Known issues", "Shown to buyers. Hiding known blockers misleads them.", 3)}
      <fieldset className="flex flex-col gap-2">
        <legend className="text-sm font-medium">Asking price range (USD)</legend>
        <p className="text-xs text-bone-muted">
          The scan suggests ${suggested.low} to ${suggested.high}. Always a range, never a single number.
        </p>
        <div className="flex items-center gap-3">
          <label htmlFor="priceLow" className="sr-only">
            Low
          </label>
          <input id="priceLow" name="priceLow" type="number" min={0} step={50} defaultValue={initial.priceLow} className={`${input} w-32`} />
          <span aria-hidden="true">to</span>
          <label htmlFor="priceHigh" className="sr-only">
            High
          </label>
          <input id="priceHigh" name="priceHigh" type="number" min={1} step={50} defaultValue={initial.priceHigh} className={`${input} w-32`} aria-invalid={Boolean(err.priceHigh) || undefined} />
        </div>
        {err.priceHigh && <p className="text-xs text-amber">{err.priceHigh}</p>}
      </fieldset>
      <div className="flex items-center gap-4">
        <button type="submit" disabled={pending} className="rounded-md bg-amber px-5 py-2.5 font-medium text-slate disabled:opacity-60">
          {pending ? "Saving…" : "Save"}
        </button>
        <p role="status" className="text-sm text-bone-muted">
          {state.ok ?? state.error ?? ""}
        </p>
      </div>
    </form>
  );
}
