"use client";

import Link from "next/link";
import { useOptimistic, useState, useTransition } from "react";
import { moveCardAction } from "./actions";

const COLUMNS = [
  { id: "drafted", label: "Drafted" },
  { id: "listed", label: "Listed" },
  { id: "inquiry", label: "Inquiry" },
  { id: "negotiating", label: "Negotiating" },
  { id: "sold", label: "Sold" },
] as const;
type Status = (typeof COLUMNS)[number]["id"];

export interface Card {
  id: string;
  title: string;
  repo: string;
  status: Status;
  priceLow: number;
  priceHigh: number;
  published: boolean;
  takenDown: boolean;
  threads: number;
  unread: number;
  verdict: string;
  score: number;
}

export function Board({ cards }: { cards: Card[] }) {
  const [optimistic, setOptimistic] = useOptimistic(cards, (state, move: { id: string; status: Status }) =>
    state.map((c) => (c.id === move.id ? { ...c, status: move.status } : c)),
  );
  const [, startTransition] = useTransition();
  const [dragId, setDragId] = useState<string | null>(null);
  const [overCol, setOverCol] = useState<Status | null>(null);
  const [announce, setAnnounce] = useState("");

  function move(id: string, status: Status) {
    const card = optimistic.find((c) => c.id === id);
    if (!card || card.status === status) return;
    startTransition(async () => {
      setOptimistic({ id, status });
      const { ok } = await moveCardAction(id, status);
      setAnnounce(ok ? `Moved “${card.title}” to ${COLUMNS.find((c) => c.id === status)?.label}.` : "The card could not be moved.");
    });
  }

  return (
    <>
      <p aria-live="polite" className="sr-only">
        {announce}
      </p>
      <div className="grid gap-4 overflow-x-auto pb-4 md:grid-cols-5">
        {COLUMNS.map((col) => {
          const colCards = optimistic.filter((c) => c.status === col.id);
          return (
            <section
              key={col.id}
              aria-labelledby={`col-${col.id}`}
              onDragOver={(e) => {
                e.preventDefault();
                setOverCol(col.id);
              }}
              onDragLeave={() => setOverCol((c) => (c === col.id ? null : c))}
              onDrop={(e) => {
                e.preventDefault();
                const id = e.dataTransfer.getData("text/plain") || dragId;
                if (id) move(id, col.id);
                setDragId(null);
                setOverCol(null);
              }}
              className={`flex min-h-48 min-w-56 flex-col gap-3 rounded-lg border p-3 ${
                overCol === col.id ? "border-amber bg-amber/5" : "border-bone-muted/15 bg-slate-raised/50"
              }`}
            >
              <h2 id={`col-${col.id}`} className="flex items-center justify-between text-sm font-semibold">
                {col.label}
                <span className="font-mono text-xs text-bone-muted">{colCards.length}</span>
              </h2>
              {colCards.map((card) => (
                <article
                  key={card.id}
                  draggable
                  onDragStart={(e) => {
                    e.dataTransfer.setData("text/plain", card.id);
                    e.dataTransfer.effectAllowed = "move";
                    setDragId(card.id);
                  }}
                  className="cursor-grab rounded-md border border-bone-muted/20 bg-slate p-3 text-sm active:cursor-grabbing"
                >
                  <h3 className="font-medium">
                    <Link href={`/tracker/${card.id}`} className="hover:text-amber">
                      {card.title}
                    </Link>
                  </h3>
                  <p className="truncate font-mono text-[11px] text-bone-muted">{card.repo}</p>
                  <p className="mt-1 text-xs text-bone-muted">
                    ${card.priceLow}–${card.priceHigh} · {card.verdict} · {card.score}/100
                  </p>
                  <p className="mt-1 text-xs">
                    {card.takenDown ? (
                      <span className="text-red-300">Taken down</span>
                    ) : card.published ? (
                      <span className="text-revive">Published</span>
                    ) : (
                      <span className="text-bone-muted">Not published</span>
                    )}
                    {card.threads > 0 && (
                      <span className="ml-2 text-bone-muted">
                        {card.threads} {card.threads === 1 ? "buyer" : "buyers"}
                        {card.unread > 0 && <span className="ml-1 rounded-full bg-amber px-1.5 font-semibold text-slate">{card.unread} new</span>}
                      </span>
                    )}
                  </p>
                  {/* Keyboard and screen-reader alternative to drag and drop (FR-14.2, FR-20). */}
                  <label htmlFor={`move-${card.id}`} className="sr-only">
                    Move “{card.title}” to column
                  </label>
                  <select
                    id={`move-${card.id}`}
                    value={card.status}
                    onChange={(e) => move(card.id, e.target.value as Status)}
                    className="mt-2 w-full rounded border border-bone-muted/30 bg-slate-raised px-2 py-1 text-xs"
                  >
                    {COLUMNS.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </article>
              ))}
            </section>
          );
        })}
      </div>
    </>
  );
}
