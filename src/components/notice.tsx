"use client";

import { useEffect, useRef, useState } from "react";
import type { NoticeTone } from "@/lib/notice";

export const NOTICE_MS = 6000;

// Success messages fade after 6 seconds (paused while hovered or focused);
// errors stay until dismissed. Either way the notice is removed from the URL,
// so a refresh or a shared link doesn't show it again.
export function Notice({ message, tone = "success", className = "" }: { message: string; tone?: NoticeTone; className?: string }) {
  const [state, setState] = useState<"shown" | "leaving" | "gone">("shown");
  const paused = useRef(false);

  useEffect(() => {
    const url = new URL(window.location.href);
    if (url.searchParams.has("notice") || url.searchParams.has("tone")) {
      url.searchParams.delete("notice");
      url.searchParams.delete("tone");
      window.history.replaceState(window.history.state, "", `${url.pathname}${url.search}${url.hash}`);
    }
  }, []);

  useEffect(() => {
    if (tone === "error" || state !== "shown") return;
    let left = NOTICE_MS;
    let last = Date.now();
    const id = setInterval(() => {
      const now = Date.now();
      if (!paused.current) left -= now - last;
      last = now;
      if (left <= 0) setState("leaving");
    }, 200);
    return () => clearInterval(id);
  }, [tone, state]);

  useEffect(() => {
    if (state !== "leaving") return;
    const id = setTimeout(() => setState("gone"), 300);
    return () => clearTimeout(id);
  }, [state]);

  if (state === "gone") return null;
  const colours = tone === "error" ? "border-red-400/40 bg-red-400/10" : "border-amber/40 bg-amber/10";
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      onMouseEnter={() => (paused.current = true)}
      onMouseLeave={() => (paused.current = false)}
      onFocus={() => (paused.current = true)}
      onBlur={() => (paused.current = false)}
      className={`notice flex items-start gap-3 rounded border p-3 text-sm ${colours} ${state === "leaving" ? "notice-leaving" : ""} ${className}`}
    >
      <p className="flex-1">{message}</p>
      <button type="button" onClick={() => setState("gone")} className="-m-1 rounded px-2 py-1 text-bone-muted hover:text-bone" aria-label="Dismiss message">
        ×
      </button>
    </div>
  );
}
