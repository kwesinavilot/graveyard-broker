"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Spinner } from "@/components/submit-button";

interface Repo {
  fullName: string;
  name: string;
  url: string;
  description: string | null;
  pushedAt: string;
  stars: number;
  language: string | null;
  fork: boolean;
  archived: boolean;
  scan: { id: string; verdict: string; score: number } | null;
}

type RowState = { state: "queued" } | { state: "scanning"; detail: string } | { state: "done"; scanId: string; cached: boolean } | { state: "error"; message: string; code: string };

const MAX_PER_BATCH = 10;

function age(iso: string): string {
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000);
  if (days < 60) return `${days} days ago`;
  if (days < 730) return `${Math.round(days / 30)} months ago`;
  return `${Math.round(days / 365)} years ago`;
}

export function RepoPicker({ repos, credits }: { repos: Repo[]; credits: number }) {
  const router = useRouter();
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [filter, setFilter] = useState("");
  const [hideForks, setHideForks] = useState(true);
  const [rows, setRows] = useState<Record<string, RowState>>({});
  const [running, setRunning] = useState(false);

  const shown = useMemo(() => {
    const q = filter.trim().toLowerCase();
    return repos.filter((r) => (!hideForks || !r.fork) && (!q || `${r.name} ${r.description ?? ""} ${r.language ?? ""}`.toLowerCase().includes(q)));
  }, [repos, filter, hideForks]);

  function toggle(fullName: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(fullName)) next.delete(fullName);
      else if (next.size < MAX_PER_BATCH) next.add(fullName);
      return next;
    });
  }

  async function scanOne(repo: Repo): Promise<boolean> {
    setRows((r) => ({ ...r, [repo.fullName]: { state: "scanning", detail: "Starting" } }));
    try {
      const res = await fetch("/api/scan", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ url: repo.url }) });
      const reader = res.body!.pipeThrough(new TextDecoderStream()).getReader();
      let buffer = "";
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += value;
        let nl: number;
        while ((nl = buffer.indexOf("\n")) >= 0) {
          const line = buffer.slice(0, nl).trim();
          buffer = buffer.slice(nl + 1);
          if (!line) continue;
          const e = JSON.parse(line);
          if (e.type === "step") setRows((r) => ({ ...r, [repo.fullName]: { state: "scanning", detail: e.message } }));
          else if (e.type === "done") {
            setRows((r) => ({ ...r, [repo.fullName]: { state: "done", scanId: e.scanId, cached: e.cached } }));
            return true;
          } else {
            setRows((r) => ({ ...r, [repo.fullName]: { state: "error", message: e.message, code: e.code } }));
            // Out of credits or rate limited: stop the batch.
            return !["needs_credits", "needs_account", "rate_limited"].includes(e.code);
          }
        }
      }
    } catch {
      setRows((r) => ({ ...r, [repo.fullName]: { state: "error", message: "The connection dropped. Nothing was charged.", code: "offline" } }));
    }
    return true;
  }

  async function scanSelected() {
    const batch = repos.filter((r) => selected.has(r.fullName));
    setRunning(true);
    setRows(Object.fromEntries(batch.map((r) => [r.fullName, { state: "queued" } as RowState])));
    // One at a time: gentle on GitHub's rate limit, and credits are used in order.
    for (const repo of batch) {
      if (!(await scanOne(repo))) {
        setRows((r) => {
          const next = { ...r };
          for (const b of batch) if (next[b.fullName]?.state === "queued") next[b.fullName] = { state: "error", message: "Skipped", code: "skipped" };
          return next;
        });
        break;
      }
    }
    setRunning(false);
    setSelected(new Set());
    router.refresh();
  }

  const newScans = repos.filter((r) => selected.has(r.fullName) && !r.scan).length;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <label htmlFor="repo-filter" className="sr-only">
          Filter repos
        </label>
        <input id="repo-filter" type="search" value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Filter by name or language" className="flex-1 rounded-md border border-bone-muted/40 bg-slate-raised px-3 py-2 text-sm" />
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={hideForks} onChange={(e) => setHideForks(e.target.checked)} /> Hide forks
        </label>
        <p aria-live="polite" className="text-sm text-bone-muted">
          {selected.size} selected{selected.size >= MAX_PER_BATCH ? ` (max ${MAX_PER_BATCH} at a time)` : ""}
        </p>
      </div>

      <ul className="flex flex-col divide-y divide-bone-muted/10 rounded-lg border border-bone-muted/15">
        {shown.map((r) => {
          const row = rows[r.fullName];
          return (
            <li key={r.fullName} className="flex flex-wrap items-center gap-3 p-3 text-sm">
              <input
                type="checkbox"
                id={`repo-${r.fullName}`}
                checked={selected.has(r.fullName)}
                onChange={() => toggle(r.fullName)}
                disabled={running || (!selected.has(r.fullName) && selected.size >= MAX_PER_BATCH)}
                aria-describedby={`repo-${r.fullName}-meta`}
              />
              <label htmlFor={`repo-${r.fullName}`} className="min-w-0 flex-1 cursor-pointer">
                <span className="font-medium">{r.name}</span>
                {r.archived && <span className="ml-2 text-xs text-archive">archived</span>}
                {r.fork && <span className="ml-2 text-xs text-bone-muted">fork</span>}
                <span id={`repo-${r.fullName}-meta`} className="block truncate text-xs text-bone-muted">
                  {[r.language, `${r.stars} stars`, `pushed ${age(r.pushedAt)}`, r.description].filter(Boolean).join(" · ")}
                </span>
              </label>
              <span className="text-xs" aria-live="polite">
                {row?.state === "queued" && <span className="text-bone-muted">Queued</span>}
                {row?.state === "scanning" && (
                  <span className="inline-flex items-center gap-1.5 text-amber">
                    <Spinner /> {row.detail}
                  </span>
                )}
                {row?.state === "done" && (
                  <Link href={`/scans/${row.scanId}`} className="text-revive underline">
                    {row.cached ? "Report (from cache)" : "Report ready"}
                  </Link>
                )}
                {row?.state === "error" && (
                  <span className="text-amber">
                    {row.message} {row.code === "needs_credits" && <Link href="/credits" className="underline">Buy scans</Link>}
                  </span>
                )}
                {!row && r.scan && (
                  <Link href={`/scans/${r.scan.id}`} className="text-bone-muted underline hover:text-amber">
                    Scanned: {r.scan.verdict}, {r.scan.score}/100
                  </Link>
                )}
              </span>
            </li>
          );
        })}
        {shown.length === 0 && <li className="p-4 text-sm text-bone-muted">No repos match.</li>}
      </ul>

      <div className="flex flex-wrap items-center gap-4">
        <button type="button" onClick={scanSelected} disabled={running || selected.size === 0} className="btn inline-flex items-center gap-2 rounded-md bg-amber px-5 py-2.5 font-medium text-slate disabled:opacity-60">
          {running && <Spinner />}
          {running ? "Scanning…" : `Scan ${selected.size || ""} selected`.replace("  ", " ")}
        </button>
        <p className="text-xs text-bone-muted">
          Up to {newScans} new {newScans === 1 ? "scan" : "scans"}; you have {credits} {credits === 1 ? "credit" : "credits"} (plus a free scan if unused). Repos whose latest commit
          was already scanned are free.
        </p>
      </div>
    </div>
  );
}
