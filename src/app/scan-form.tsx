"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";

type Step = "fetching" | "reading" | "dependencies" | "verdict" | "saving";
type ScanEvent =
  | { type: "step"; step: Step; message: string; filesRead?: number; filesInTree?: number }
  | { type: "done"; scanId: string; cached: boolean }
  | { type: "error"; code: string; message: string; retryAt?: string };

const STEPS: { id: Step; label: string }[] = [
  { id: "fetching", label: "Fetching the repo" },
  { id: "reading", label: "Reading files" },
  { id: "dependencies", label: "Checking dependencies" },
  { id: "verdict", label: "Writing the verdict" },
];

// Same rule as the server (FR-01), so most typos are caught before a request.
const URL_SHAPE = /^https:\/\/(www\.)?github\.com\/[A-Za-z0-9-]{1,39}\/[A-Za-z0-9._-]{1,100}(\.git)?\/?$/;

export function ScanForm() {
  const router = useRouter();
  const [url, setUrl] = useState("");
  const [running, setRunning] = useState(false);
  const [step, setStep] = useState<Step | null>(null);
  const [detail, setDetail] = useState<string>("");
  const [error, setError] = useState<{ code: string; message: string; retryAt?: string } | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  async function scan(event?: FormEvent) {
    event?.preventDefault();
    setError(null);
    const value = url.trim();
    if (!URL_SHAPE.test(value)) {
      setError({ code: "invalid_url", message: "Use a public repo URL like https://github.com/owner/repo." });
      inputRef.current?.focus();
      return;
    }
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      setError({ code: "offline", message: "You appear to be offline. Check your connection and try again." });
      return;
    }
    setRunning(true);
    setStep("fetching");
    setDetail("");
    try {
      const res = await fetch("/api/scan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: value }),
      });
      if (!res.body) throw new Error("no body");
      const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
      let buffer = "";
      for (;;) {
        const { done, value: chunk } = await reader.read();
        if (done) break;
        buffer += chunk;
        let nl: number;
        while ((nl = buffer.indexOf("\n")) >= 0) {
          const line = buffer.slice(0, nl).trim();
          buffer = buffer.slice(nl + 1);
          if (!line) continue;
          const e = JSON.parse(line) as ScanEvent;
          if (e.type === "step") {
            setStep(e.step);
            setDetail(e.filesInTree ? `${e.filesRead} of ${e.filesInTree} files` : e.message);
          } else if (e.type === "done") {
            setStep("saving");
            setDetail(e.cached ? "Loaded the saved report for this commit" : "Done");
            router.push(`/scans/${e.scanId}`);
            return;
          } else {
            setError(e);
            setRunning(false);
            return;
          }
        }
      }
      setError({ code: "internal", message: "The scan stopped early. Nothing was charged. Try again." });
    } catch {
      setError({
        code: "offline",
        message: navigator.onLine ? "The connection dropped during the scan. Nothing was charged." : "You went offline during the scan.",
      });
    }
    setRunning(false);
  }

  const activeIndex = step ? STEPS.findIndex((s) => s.id === step) : -1;

  return (
    <div className="flex flex-col gap-4">
      <form onSubmit={scan} className="flex flex-col gap-3 sm:flex-row" aria-label="Scan a repo" noValidate>
        <label htmlFor="repo-url" className="sr-only">
          Public GitHub repo URL
        </label>
        <input
          ref={inputRef}
          id="repo-url"
          name="url"
          type="url"
          inputMode="url"
          autoComplete="off"
          spellCheck={false}
          placeholder="https://github.com/owner/repo"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          aria-invalid={error?.code === "invalid_url" || undefined}
          aria-describedby={error ? "scan-error" : undefined}
          disabled={running}
          className="flex-1 rounded-md border border-bone-muted/40 bg-slate-raised px-4 py-3 font-mono text-sm placeholder:text-bone-muted disabled:opacity-60"
        />
        <button type="submit" disabled={running} className="rounded-md bg-amber px-6 py-3 font-medium text-slate disabled:opacity-60">
          {running ? "Scanning…" : "Scan"}
        </button>
      </form>

      {running && (
        <div role="status" aria-live="polite" className="rounded-lg border border-bone-muted/20 bg-slate-raised p-5">
          <div className="lantern-track mb-4" aria-hidden="true">
            <div className="lantern" />
          </div>
          <ol className="flex flex-col gap-2 text-sm">
            {STEPS.map((s, i) => (
              <li key={s.id} className={i < activeIndex ? "text-bone-muted" : i === activeIndex ? "text-bone" : "text-bone-muted/50"}>
                <span aria-hidden="true">{i < activeIndex ? "✓ " : i === activeIndex ? "→ " : "· "}</span>
                {s.label}
                {i === activeIndex && detail && <span className="ml-2 font-mono text-xs text-bone-muted">{detail}</span>}
                <span className="sr-only">{i < activeIndex ? " (done)" : i === activeIndex ? " (in progress)" : ""}</span>
              </li>
            ))}
          </ol>
        </div>
      )}

      {error && (
        <div id="scan-error" role="alert" className="rounded-lg border border-amber/40 bg-amber/10 p-4 text-sm">
          <p>{error.message}</p>
          {error.retryAt && <p className="mt-1 text-bone-muted">Try again after {new Date(error.retryAt).toLocaleTimeString()}.</p>}
          <div className="mt-3 flex flex-wrap gap-3">
            {error.code === "needs_account" && (
              <Link href="/sign-up?next=/credits" className="rounded bg-amber px-3 py-1.5 font-medium text-slate">
                Create an account
              </Link>
            )}
            {error.code === "needs_credits" && (
              <Link href="/credits" className="rounded bg-amber px-3 py-1.5 font-medium text-slate">
                Buy a scan ($10)
              </Link>
            )}
            {["offline", "upstream", "internal", "rate_limited"].includes(error.code) && (
              <button type="button" onClick={() => scan()} className="rounded border border-bone-muted/40 px-3 py-1.5">
                Retry
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
