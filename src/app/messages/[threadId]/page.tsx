import type { Metadata } from "next";
import { ThreadSkeleton, Reveal } from "@/components/skeleton";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth/session";
import { getThread, listMessages } from "@/lib/messaging";
import { listOffers } from "@/lib/offers";
import { OffersPanel } from "./offers-panel";
import { ThreadView } from "./thread-view";

export const metadata: Metadata = { title: "Conversation · Graveyard Broker", robots: { index: false } };

export default function ThreadPage({ params, searchParams }: PageProps<"/messages/[threadId]">) {
  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-6 py-10">
      <Reveal label="Loading the conversation" fallback={<ThreadSkeleton />}>
        <Thread params={params} searchParams={searchParams} />
      </Reveal>
    </main>
  );
}

async function Thread({ params, searchParams }: Pick<PageProps<"/messages/[threadId]">, "params" | "searchParams">) {
  const { threadId } = await params;
  const sp = await searchParams;
  const user = await requireUser(`/messages/${threadId}`);
  const data = await getThread(user.id, threadId);
  if (!data) notFound();
  const [rows, offers] = await Promise.all([listMessages(user.id, threadId).then((r) => r ?? []), listOffers(user.id, threadId)]);
  const notice = typeof sp.notice === "string" ? sp.notice.slice(0, 200) : null;
  const initial = rows.map((m) => ({
    id: m.id,
    mine: m.senderId === user.id,
    body: m.body,
    kind: m.kind,
    createdAt: m.createdAt.toISOString(),
    read: Boolean(m.readAt),
  }));

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link href="/messages" className="text-sm text-bone-muted hover:text-amber">
            ← All messages
          </Link>
          <h1 className="mt-2 font-display text-2xl font-semibold">
            {data.isOwner ? `${data.otherName} is asking about` : `You and ${data.otherName} about`}{" "}
            <Link href={`/l/${data.listing.slug}`} className="underline hover:text-amber">
              {data.listing.title}
            </Link>
          </h1>
          {data.thread.offer && <p className="mt-1 text-sm text-bone-muted">Offer range: {data.thread.offer}</p>}
        </div>
        <div className="flex flex-col items-end gap-2 text-sm">
          {data.isOwner && (
            <Link href={`/tracker/${data.listing.id}`} className="rounded border border-bone-muted/30 px-3 py-1.5">
              Tracker card
            </Link>
          )}
          <Link href={`/report-content?thread=${threadId}`} className="text-xs text-bone-muted underline hover:text-amber">
            Report this conversation
          </Link>
        </div>
      </header>
      {sp.sent === "1" && (
        <p role="status" className="rounded border border-revive/40 bg-revive/10 p-3 text-sm">
          Inquiry sent. The seller sees it on their tracker, and replies will appear here.
        </p>
      )}
      <p className="text-xs text-bone-muted">
        Keep negotiation here so both sides have a record. Graveyard Broker does not handle payment; never send money or credentials through chat.
      </p>
      {notice && (
        <p role="status" className="rounded border border-amber/40 bg-amber/10 p-3 text-sm">
          {notice}
        </p>
      )}
      <OffersPanel threadId={threadId} offers={offers} otherName={data.otherName} closed={Boolean(data.listing.takenDownAt) || data.listing.status === "sold"} />
      <ThreadView threadId={threadId} otherName={data.otherName} initial={initial} />
    </div>
  );
}
