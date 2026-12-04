import { desc, eq } from "drizzle-orm";
import { SubmitButton } from "@/components/submit-button";
import { FormSkeleton, Reveal } from "@/components/skeleton";
import type { Metadata } from "next";
import { db } from "@/db";
import { creditEvents } from "@/db/schema";
import { requireUser } from "@/lib/auth/session";
import { shortDate } from "@/lib/format";
import { testCheckoutAction } from "./actions";

export const metadata: Metadata = { title: "Scans and checkout · Graveyard Broker", robots: { index: false } };

const NOTICES: Record<string, string> = {
  "checkout-disabled": "Checkout isn't enabled on this deployment.",
  "bad-quantity": "Choose between 1 and 10 scans.",
  "bad-card": "In test mode, use the test card 4242 4242 4242 4242.",
};

export default function CreditsPage({ searchParams }: PageProps<"/credits">) {
  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-6 py-10">
      <h1 className="font-display text-3xl font-semibold">Scans</h1>
      <Reveal label="Loading" fallback={<div className="mt-6"><FormSkeleton fields={3} /></div>}>
        <Credits searchParams={searchParams} />
      </Reveal>
    </main>
  );
}

async function Credits({ searchParams }: Pick<PageProps<"/credits">, "searchParams">) {
  const user = await requireUser("/credits");
  const sp = await searchParams;
  const n = typeof sp.notice === "string" ? sp.notice : "";
  const notice = n.startsWith("bought-") ? `Added ${n.slice(7)} scan${n.slice(7) === "1" ? "" : "s"}. No real payment was taken.` : NOTICES[n];
  const history = await db.select().from(creditEvents).where(eq(creditEvents.userId, user.id)).orderBy(desc(creditEvents.createdAt)).limit(30);
  const testMode = process.env.CHECKOUT_MODE === "test";
  const input = "rounded-md border border-bone-muted/40 bg-slate px-3 py-2 text-sm";

  return (
    <div className="mt-6 flex flex-col gap-8">
      {notice && (
        <p role="status" className="rounded border border-amber/40 bg-amber/10 p-3 text-sm">
          {notice}
        </p>
      )}
      <section className="rounded-lg border border-bone-muted/15 bg-slate-raised p-5">
        <p className="font-display text-4xl font-semibold">{user.credits}</p>
        <p className="text-sm text-bone-muted">
          {user.credits === 1 ? "scan" : "scans"} left. Each new scan costs one. Re-scanning a repo at a commit that was already scanned is free.
        </p>
      </section>

      <section aria-labelledby="buy-heading" className="rounded-lg border border-amber/30 bg-slate-raised p-5">
        <h2 id="buy-heading" className="font-display text-xl font-semibold">
          Buy scans · $10 each
        </h2>
        {testMode ? (
          <>
            <p className="mt-1 rounded border border-amber/40 bg-amber/10 px-2 py-1 text-xs">
              Test mode: no real charge. Use the test card 4242 4242 4242 4242.
            </p>
            <form action={testCheckoutAction} className="mt-4 flex flex-col gap-3">
              <label htmlFor="quantity" className="text-sm">
                Number of scans
              </label>
              <select id="quantity" name="quantity" defaultValue="1" className={`${input} w-32`}>
                {[1, 2, 3, 5, 10].map((q) => (
                  <option key={q} value={q}>
                    {q} (${q * 10})
                  </option>
                ))}
              </select>
              <label htmlFor="card" className="text-sm">
                Card number
              </label>
              <input id="card" name="card" inputMode="numeric" autoComplete="off" defaultValue="4242 4242 4242 4242" className={`${input} font-mono`} />
              <SubmitButton pendingLabel="Processing…" className="self-start rounded-md bg-amber px-5 py-2.5 font-medium text-slate">
                Pay (test)
              </SubmitButton>
            </form>
          </>
        ) : (
          <p className="mt-2 text-sm text-bone-muted">Payments aren&apos;t live yet. Set CHECKOUT_MODE=test to enable the test checkout.</p>
        )}
      </section>

      <section aria-labelledby="history-heading">
        <h2 id="history-heading" className="font-display text-xl font-semibold">
          History
        </h2>
        {history.length === 0 ? (
          <p className="mt-2 text-sm text-bone-muted">No credit changes yet.</p>
        ) : (
          <table className="mt-3 w-full text-left text-sm">
            <thead className="text-bone-muted">
              <tr>
                <th className="py-1 font-normal">Date</th>
                <th className="py-1 font-normal">Change</th>
                <th className="py-1 font-normal">Reason</th>
              </tr>
            </thead>
            <tbody>
              {history.map((h) => (
                <tr key={h.id} className="border-t border-bone-muted/10">
                  <td className="py-1.5">{shortDate(h.createdAt)}</td>
                  <td className="py-1.5 font-mono">{h.delta > 0 ? `+${h.delta}` : h.delta}</td>
                  <td className="py-1.5 text-bone-muted">{h.reason.startsWith("scan:") ? "Scan" : h.reason.startsWith("test_checkout") ? "Test checkout" : h.reason}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}
