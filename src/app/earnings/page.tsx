import { Clock, CreditCard, Landmark, Wallet, type LucideIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { FormSkeleton, Reveal } from "@/components/skeleton";
import { requireUser } from "@/lib/auth/session";
import { acceptedDeals, summarise } from "@/lib/earnings";
import { money, shortDate } from "@/lib/format";

export const metadata: Metadata = { title: "Earnings · Graveyard Broker", robots: { index: false } };

// Payout providers (v0.14.0). None are connected yet; each is shown as coming soon.
const PROVIDERS: { id: string; name: string; Icon: LucideIcon; accent: string; body: string }[] = [
  { id: "stripe", name: "Stripe", Icon: CreditCard, accent: "text-[#a5a1ff] bg-[#635bff]/15 border-[#635bff]/30", body: "Card payments and payouts to your bank in 40+ countries." },
  { id: "paypal", name: "PayPal", Icon: Wallet, accent: "text-[#7cc4ff] bg-[#0070e0]/15 border-[#0070e0]/30", body: "Get paid to your PayPal balance and withdraw to your bank." },
  { id: "paystack", name: "Paystack", Icon: Landmark, accent: "text-[#5fe1f0] bg-[#09a5db]/15 border-[#09a5db]/30", body: "Payouts in Ghana, Nigeria, Kenya and South Africa, to banks and mobile money." },
];

export default function EarningsPage() {
  return (
    <main className="mx-auto w-full max-w-4xl flex-1 px-6 py-10">
      <h1 className="font-display text-3xl font-semibold">Earnings</h1>
      <p className="mt-1 max-w-2xl text-sm text-bone-muted">
        Track the deals you&apos;ve agreed. Payments don&apos;t go through Graveyard Broker yet: you and the buyer settle them directly.
      </p>
      <Reveal label="Loading earnings" fallback={<div className="mt-6"><FormSkeleton fields={3} /></div>}>
        <Earnings />
      </Reveal>
    </main>
  );
}

async function Earnings() {
  const user = await requireUser("/earnings");
  const deals = await acceptedDeals(user.id);
  const s = summarise(deals);

  return (
    <div className="mt-8 flex flex-col gap-10">
      <section aria-labelledby="summary-heading">
        <h2 id="summary-heading" className="sr-only">
          Summary
        </h2>
        <dl className="grid gap-4 sm:grid-cols-3">
          {[
            { label: "Agreed in accepted offers", value: money(s.acceptedTotal), sub: `${s.acceptedCount} ${s.acceptedCount === 1 ? "offer" : "offers"}` },
            { label: "On projects marked Sold", value: money(s.soldTotal), sub: `${s.soldCount} ${s.soldCount === 1 ? "project" : "projects"}` },
            { label: "Paid out through Graveyard Broker", value: money(0), sub: "Payouts are coming soon" },
          ].map((c) => (
            <div key={c.label} className="rounded-lg border border-bone-muted/15 bg-slate-raised p-5">
              <dt className="text-xs text-bone-muted">{c.label}</dt>
              <dd className="mt-1 font-display text-3xl font-semibold">{c.value}</dd>
              <dd className="text-xs text-bone-muted">{c.sub}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section aria-labelledby="payouts-heading" className="flex flex-col gap-4">
        <div>
          <h2 id="payouts-heading" className="font-display text-xl font-semibold">
            Payout methods
          </h2>
          <p className="mt-1 text-sm text-bone-muted">Connect an account to get paid through Graveyard Broker. These are on the way.</p>
        </div>
        <ul className="grid gap-4 md:grid-cols-3">
          {PROVIDERS.map((p) => (
            <li key={p.id} className="flex flex-col gap-3 rounded-lg border border-bone-muted/15 bg-slate-raised p-5">
              <div className="flex items-center justify-between gap-2">
                <span className={`inline-flex h-10 w-10 items-center justify-center rounded-lg border ${p.accent}`}>
                  <p.Icon aria-hidden="true" className="h-5 w-5" strokeWidth={1.75} />
                </span>
                <span className="inline-flex items-center gap-1 rounded-full border border-amber/40 bg-amber/10 px-2 py-0.5 text-[11px] font-medium text-amber">
                  <Clock aria-hidden="true" className="h-3 w-3" />
                  Coming soon
                </span>
              </div>
              <h3 className="font-display text-lg font-semibold">{p.name}</h3>
              <p className="text-sm text-bone-muted">{p.body}</p>
              <button type="button" disabled aria-disabled="true" className="mt-auto cursor-not-allowed rounded-md border border-bone-muted/25 px-4 py-2 text-sm text-bone-muted opacity-60">
                Connect {p.name}
                <span className="sr-only"> (coming soon)</span>
              </button>
            </li>
          ))}
        </ul>
        <p className="text-xs text-bone-muted">Availability depends on your country. Until payouts launch, agree the payment method with the buyer in writing.</p>
      </section>

      <section aria-labelledby="deals-heading">
        <h2 id="deals-heading" className="font-display text-xl font-semibold">
          Accepted offers
        </h2>
        {deals.length === 0 ? (
          <p className="mt-2 text-sm text-bone-muted">
            No accepted offers yet. They appear here when you accept a buyer&apos;s offer in{" "}
            <Link href="/messages" className="text-amber underline">
              Messages
            </Link>
            .
          </p>
        ) : (
          <ul className="mt-3 flex flex-col divide-y divide-bone-muted/10 rounded-lg border border-bone-muted/15">
            {deals.map((d, i) => (
              <li key={`${d.listingId}-${i}`} className="flex flex-wrap items-center gap-3 p-4 text-sm">
                <span className="flex-1">
                  <Link href={`/tracker/${d.listingId}`} className="font-medium hover:text-amber">
                    {d.title}
                  </Link>
                  <span className="block text-xs text-bone-muted">
                    {d.buyerName}
                    {d.acceptedAt && <> · accepted {shortDate(d.acceptedAt)}</>}
                  </span>
                </span>
                <span className={`rounded border px-1.5 text-xs ${d.sold ? "border-revive/50 text-revive" : "border-amber/50 text-amber"}`}>{d.sold ? "Sold" : "In progress"}</span>
                <span className="font-display text-lg">{money(d.amount)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
