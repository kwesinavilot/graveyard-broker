"use client";

import { useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";

// Hero switch between selling and buying (pattern from Acquire.com's homepage).
// WAI-ARIA tabs: arrow keys move between tabs, both panels stay in the DOM.
export function AudienceTabs({ sell, buy }: { sell: ReactNode; buy: ReactNode }) {
  const [tab, setTab] = useState<"sell" | "buy">("sell");
  const id = useId();
  const refs = { sell: useRef<HTMLButtonElement>(null), buy: useRef<HTMLButtonElement>(null) };

  function onKey(e: KeyboardEvent) {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight" && e.key !== "Home" && e.key !== "End") return;
    e.preventDefault();
    const next = tab === "sell" ? "buy" : "sell";
    setTab(next);
    refs[next].current?.focus();
  }

  const tabClass = (on: boolean) =>
    `rounded-full px-4 py-1.5 text-sm font-medium transition-colors ${on ? "bg-amber text-slate" : "text-bone-muted hover:text-bone"}`;

  return (
    <div className="flex flex-col gap-4">
      <div role="tablist" aria-label="What do you want to do?" onKeyDown={onKey} className="inline-flex self-start rounded-full border border-bone-muted/25 bg-slate-raised p-1">
        {(["sell", "buy"] as const).map((t) => (
          <button
            key={t}
            ref={refs[t]}
            type="button"
            role="tab"
            id={`${id}-${t}-tab`}
            aria-selected={tab === t}
            aria-controls={`${id}-${t}-panel`}
            tabIndex={tab === t ? 0 : -1}
            onClick={() => setTab(t)}
            className={tabClass(tab === t)}
          >
            {t === "sell" ? "I'm selling" : "I'm buying"}
          </button>
        ))}
      </div>
      <div role="tabpanel" id={`${id}-sell-panel`} aria-labelledby={`${id}-sell-tab`} hidden={tab !== "sell"}>
        {sell}
      </div>
      <div role="tabpanel" id={`${id}-buy-panel`} aria-labelledby={`${id}-buy-tab`} hidden={tab !== "buy"}>
        {buy}
      </div>
    </div>
  );
}
