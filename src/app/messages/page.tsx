import type { Metadata } from "next";
import { ListSkeleton, Reveal } from "@/components/skeleton";
import Link from "next/link";
import { requireUser } from "@/lib/auth/session";
import { money, shortDate } from "@/lib/format";
import { listThreads } from "@/lib/messaging";

export const metadata: Metadata = { title: "Messages · Graveyard Broker", robots: { index: false } };

export default function MessagesPage() {
  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-6 py-10">
      <h1 className="font-display text-3xl font-semibold">Messages</h1>
      <Reveal label="Loading conversations" fallback={<div className="mt-6"><ListSkeleton rows={4} /></div>}>
        <Threads />
      </Reveal>
    </main>
  );
}

async function Threads() {
  const user = await requireUser("/messages");
  const threads = await listThreads(user.id);
  if (threads.length === 0) {
    return (
      <p className="mt-6 text-bone-muted">
        No conversations yet. Buyers who contact you about a listing, and sellers you contact, appear here.
      </p>
    );
  }
  return (
    <ul className="mt-6 flex flex-col divide-y divide-bone-muted/10 rounded-lg border border-bone-muted/15">
      {threads.map((t) => (
        <li key={t.id}>
          <Link href={`/messages/${t.id}`} className="flex flex-wrap items-center gap-3 p-4 hover:bg-slate-raised">
            <span className="rounded border border-bone-muted/30 px-1.5 py-0.5 text-xs text-bone-muted">
              {t.role === "seller" ? "Selling" : "Buying"}
            </span>
            <span className="flex-1 font-medium">
              {t.listingTitle}
              {t.role === "seller" && <span className="font-normal text-bone-muted"> · {t.buyerName}</span>}
            </span>
            {t.acceptedOffer ? (
              <span className="text-xs text-revive">Accepted {money(t.acceptedOffer)}</span>
            ) : t.openOffer ? (
              <span className="text-xs text-amber">Open offer {money(t.openOffer)}</span>
            ) : null}
            {t.unread > 0 && (
              <span className="rounded-full bg-amber px-2 text-xs font-semibold text-slate">
                {t.unread}
                <span className="sr-only"> unread</span>
              </span>
            )}
            <span className="text-xs text-bone-muted">{shortDate(t.lastMessageAt)}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
