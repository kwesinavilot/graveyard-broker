import { SubmitButton } from "@/components/submit-button";
import { money, shortDate } from "@/lib/format";
import { OFFER_DAYS, type OfferStatus } from "@/lib/offers";
import { makeOfferAction, respondOfferAction, withdrawOfferAction } from "./actions";

interface OfferRow {
  id: string;
  amount: number;
  terms: string;
  status: OfferStatus;
  expiresAt: Date;
  createdAt: Date;
  mine: boolean;
}

const STATUS: Record<OfferStatus, { label: string; className: string }> = {
  pending: { label: "Open", className: "border-amber/50 text-amber" },
  accepted: { label: "Accepted", className: "border-revive/50 text-revive" },
  declined: { label: "Declined", className: "border-bone-muted/40 text-bone-muted" },
  withdrawn: { label: "Withdrawn", className: "border-bone-muted/40 text-bone-muted" },
  expired: { label: "Expired", className: "border-bone-muted/40 text-bone-muted" },
};

export function OffersPanel({ threadId, offers, otherName, closed }: { threadId: string; offers: OfferRow[]; otherName: string; closed: boolean }) {
  const input = "rounded-md border border-bone-muted/40 bg-slate px-3 py-2 text-sm";
  return (
    <section aria-labelledby="offers-heading" className="rounded-lg border border-bone-muted/15 bg-slate-raised p-5">
      <h2 id="offers-heading" className="font-display text-lg font-semibold">
        Offers
      </h2>
      {offers.length === 0 ? (
        <p className="mt-1 text-sm text-bone-muted">No offers yet. Either side can make one; the other side accepts or declines.</p>
      ) : (
        <ul className="mt-3 flex flex-col gap-3">
          {offers.map((o) => {
            const s = STATUS[o.status];
            return (
              <li key={o.id} className="rounded-md border border-bone-muted/15 bg-slate p-3 text-sm">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="font-display text-xl">{money(o.amount)}</span>
                  <span className={`rounded border px-1.5 py-0.5 text-xs ${s.className}`}>{s.label}</span>
                  <span className="text-xs text-bone-muted">
                    {o.mine ? "From you" : `From ${otherName}`} · {shortDate(o.createdAt)}
                    {o.status === "pending" && ` · open until ${shortDate(o.expiresAt)}`}
                  </span>
                </div>
                {o.terms && <p className="mt-2 whitespace-pre-wrap text-bone-muted">{o.terms}</p>}
                {o.status === "pending" && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {o.mine ? (
                      <form action={withdrawOfferAction.bind(null, threadId, o.id)}>
                        <SubmitButton pendingLabel="Withdrawing…" className="rounded border border-bone-muted/30 px-3 py-1.5 text-xs">
                          Withdraw
                        </SubmitButton>
                      </form>
                    ) : (
                      <>
                        <form action={respondOfferAction.bind(null, threadId, o.id, true)}>
                          <SubmitButton pendingLabel="Accepting…" className="rounded bg-revive/20 px-3 py-1.5 text-xs font-medium text-revive">
                            Accept {money(o.amount)}
                          </SubmitButton>
                        </form>
                        <form action={respondOfferAction.bind(null, threadId, o.id, false)}>
                          <SubmitButton pendingLabel="Declining…" className="rounded border border-bone-muted/30 px-3 py-1.5 text-xs">
                            Decline
                          </SubmitButton>
                        </form>
                      </>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {!closed && (
        <details className="mt-4 group">
          <summary className="cursor-pointer text-sm text-amber underline">Make an offer</summary>
          <form action={makeOfferAction.bind(null, threadId)} className="mt-3 grid gap-3 sm:grid-cols-[10rem_10rem_1fr] sm:items-end">
            <div className="flex flex-col gap-1">
              <label htmlFor="amount" className="text-xs">
                Amount (USD)
              </label>
              <input id="amount" name="amount" type="number" min={1} max={1000000} step={1} required className={input} />
            </div>
            <div className="flex flex-col gap-1">
              <label htmlFor="days" className="text-xs">
                Open for
              </label>
              <select id="days" name="days" defaultValue="7" className={input}>
                {OFFER_DAYS.map((d) => (
                  <option key={d} value={d}>
                    {d} days
                  </option>
                ))}
              </select>
            </div>
            <div className="flex flex-col gap-1 sm:col-span-3">
              <label htmlFor="terms" className="text-xs">
                Terms <span className="text-bone-muted">(optional: what&apos;s included, handover, payment method)</span>
              </label>
              <textarea id="terms" name="terms" rows={2} maxLength={1000} className={input} />
            </div>
            <SubmitButton pendingLabel="Sending…" className="rounded-md bg-amber px-4 py-2 text-sm font-medium text-slate sm:col-span-3 sm:justify-self-start">
              Send offer
            </SubmitButton>
            <p className="text-xs text-bone-muted sm:col-span-3">
              An offer isn&apos;t a contract. Sending a new one replaces your open offer. Graveyard Broker doesn&apos;t handle payment.
            </p>
          </form>
        </details>
      )}
    </section>
  );
}
