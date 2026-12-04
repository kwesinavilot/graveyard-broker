import type { Metadata } from "next";
import { BoardSkeleton, Reveal } from "@/components/skeleton";
import Link from "next/link";
import { requireUser } from "@/lib/auth/session";
import { trackerCards } from "@/lib/listings";
import { Board, type Card } from "./board";

export const metadata: Metadata = { title: "Tracker · Graveyard Broker", robots: { index: false } };

export default function TrackerPage() {
  return (
    <main className="mx-auto w-full max-w-7xl flex-1 px-6 py-10">
      <h1 className="font-display text-3xl font-semibold">Tracker</h1>
      <p className="mt-1 max-w-2xl text-sm text-bone-muted">
        One card per listing. Drag cards between columns or use each card&apos;s menu. Publishing moves a card to Listed and the
        first inquiry moves it to Inquiry; everything else is up to you.
      </p>
      <Reveal label="Loading your board" fallback={<div className="mt-6"><BoardSkeleton /></div>}>
        <TrackerBoard />
      </Reveal>
    </main>
  );
}

async function TrackerBoard() {
  const user = await requireUser("/tracker");
  const rows = await trackerCards(user.id);
  if (rows.length === 0) {
    return (
      <p className="mt-8 text-bone-muted">
        No listings yet.{" "}
        <Link href="/" className="text-amber underline">
          Scan a repo
        </Link>{" "}
        and draft a listing from its report to put a card on the board.
      </p>
    );
  }
  const cards: Card[] = rows.map((r) => ({
    id: r.id,
    title: r.title,
    repo: r.repo,
    status: r.status,
    priceLow: r.priceLow,
    priceHigh: r.priceHigh,
    published: Boolean(r.publishedAt),
    takenDown: Boolean(r.takenDownAt),
    threads: r.threads,
    unread: r.unread,
    verdict: r.verdict,
    score: r.score,
  }));
  return (
    <div className="mt-8">
      <Board cards={cards} />
    </div>
  );
}
