"use client";

import { useActionState } from "react";
import type { InquiryState } from "./actions";

export function InquiryForm({ action }: { action: (prev: InquiryState, form: FormData) => Promise<InquiryState> }) {
  const [state, formAction, pending] = useActionState(action, {});
  return (
    <form action={formAction} className="flex flex-col gap-3">
      <label htmlFor="message" className="text-sm font-medium">
        Message to the seller
      </label>
      <textarea
        id="message"
        name="message"
        required
        minLength={10}
        maxLength={4000}
        rows={5}
        className="rounded-md border border-bone-muted/40 bg-slate px-3 py-2 text-sm"
        placeholder="What you'd use it for, and any questions about its condition."
      />
      <label htmlFor="offer" className="text-sm font-medium">
        Offer range <span className="font-normal text-bone-muted">(optional)</span>
      </label>
      <input id="offer" name="offer" maxLength={80} placeholder="e.g. $400 to $600" className="rounded-md border border-bone-muted/40 bg-slate px-3 py-2 text-sm" />
      {/* Honeypot for bots (FR-13). Hidden from people and assistive tech. */}
      <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
        <label htmlFor="website">Website</label>
        <input id="website" name="website" tabIndex={-1} autoComplete="off" />
      </div>
      {state.error && (
        <p role="alert" className="text-sm text-amber">
          {state.error}
        </p>
      )}
      <button type="submit" disabled={pending} className="rounded-md bg-amber px-5 py-2.5 font-medium text-slate disabled:opacity-60">
        {pending ? "Sending…" : "Send inquiry"}
      </button>
      <p className="text-xs text-bone-muted">The seller replies here, in your Messages. Your email is not shown to them.</p>
    </form>
  );
}
