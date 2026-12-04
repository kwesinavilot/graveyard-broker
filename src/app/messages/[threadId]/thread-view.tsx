"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";

interface Message {
  id: string;
  mine: boolean;
  body: string;
  kind?: "text" | "event";
  createdAt: string;
  read: boolean;
}

const POLL_MS = 12_000;

export function ThreadView({ threadId, otherName, initial }: { threadId: string; otherName: string; initial: Message[] }) {
  const router = useRouter();
  const [messages, setMessages] = useState<Message[]>(initial);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [offline, setOffline] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);
  const latest = useRef<string | null>(initial.at(-1)?.createdAt ?? null);

  const merge = useCallback((incoming: Message[]) => {
    if (incoming.length === 0) return;
    setMessages((prev) => {
      const seen = new Set(prev.map((m) => m.id));
      const next = [...prev, ...incoming.filter((m) => !seen.has(m.id))];
      latest.current = next.at(-1)?.createdAt ?? latest.current;
      return next;
    });
  }, []);

  const poll = useCallback(async () => {
    try {
      const q = latest.current ? `?after=${encodeURIComponent(latest.current)}` : "";
      const res = await fetch(`/api/threads/${threadId}/messages${q}`, { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as { messages: Message[] };
      merge(data.messages);
      // An offer changed on the other side: refresh the offers panel.
      if (data.messages.some((m) => m.kind === "event" && !m.mine)) router.refresh();
      setOffline(false);
    } catch {
      setOffline(true);
    }
  }, [threadId, merge, router]);

  // FR-21.2: poll every 12 seconds while the thread is open and visible.
  useEffect(() => {
    const id = setInterval(() => {
      if (document.visibilityState === "visible") void poll();
    }, POLL_MS);
    return () => clearInterval(id);
  }, [poll]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" });
  }, [messages.length]);

  async function send(e: FormEvent) {
    e.preventDefault();
    const body = draft.trim();
    if (!body) return;
    setSending(true);
    setError(null);
    try {
      const res = await fetch(`/api/threads/${threadId}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body }),
      });
      const data = (await res.json()) as { message?: Message; error?: string };
      if (!res.ok || !data.message) {
        setError(data.error ?? "The message was not sent.");
      } else {
        merge([data.message]);
        setDraft("");
      }
    } catch {
      setError("You appear to be offline. Your message was not sent.");
    }
    setSending(false);
  }

  return (
    <div className="flex flex-col gap-4">
      <ol aria-label={`Conversation with ${otherName}`} className="flex max-h-[60vh] flex-col gap-3 overflow-y-auto rounded-lg border border-bone-muted/15 bg-slate-raised p-4">
        {messages.length === 0 && <li className="text-sm text-bone-muted">No messages yet.</li>}
        {messages.map((m) =>
          m.kind === "event" ? (
            <li key={m.id} className="self-center rounded-full border border-amber/30 px-3 py-1 text-center text-xs text-bone-muted">
              <span className="text-bone">{m.mine ? "You" : otherName}</span> · {m.body}
              <span className="ml-1 text-[11px]">({new Date(m.createdAt).toLocaleDateString()})</span>
            </li>
          ) : (
          <li key={m.id} className={`max-w-[80%] rounded-lg px-3 py-2 text-sm ${m.mine ? "self-end bg-amber/15" : "self-start bg-slate"}`}>
            <span className="sr-only">{m.mine ? "You" : otherName}: </span>
            <p className="whitespace-pre-wrap break-words">{m.body}</p>
            <p className="mt-1 text-right text-[11px] text-bone-muted">
              {new Date(m.createdAt).toLocaleString()}
              {m.mine && m.read ? " · read" : ""}
            </p>
          </li>
          ),
        )}
        <div ref={endRef} />
      </ol>
      {offline && (
        <p role="status" className="text-xs text-amber">
          Can&apos;t reach the server. New messages will appear when you&apos;re back online.{" "}
          <button type="button" className="underline" onClick={() => void poll()}>
            Retry now
          </button>
        </p>
      )}
      <form onSubmit={send} className="flex flex-col gap-2">
        <label htmlFor="reply" className="text-sm font-medium">
          Reply to {otherName}
        </label>
        <textarea
          id="reply"
          rows={3}
          maxLength={4000}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) void send(e);
          }}
          aria-describedby="reply-hint"
          className="rounded-md border border-bone-muted/40 bg-slate px-3 py-2 text-sm"
        />
        <p id="reply-hint" className="text-xs text-bone-muted">
          Ctrl+Enter or ⌘+Enter to send. New messages load every few seconds.
        </p>
        {error && (
          <p role="alert" className="text-sm text-amber">
            {error}
          </p>
        )}
        <button type="submit" disabled={sending || !draft.trim()} className="self-start rounded-md bg-amber px-5 py-2 font-medium text-slate disabled:opacity-60">
          {sending ? "Sending…" : "Send"}
        </button>
      </form>
    </div>
  );
}
