import type { Metadata } from "next";
import { SubmitButton } from "@/components/submit-button";
import { Suspense } from "react";
import { submitReportAction } from "./actions";

export const metadata: Metadata = { title: "Report content · Graveyard Broker" };

export default function ReportContentPage({ searchParams }: PageProps<"/report-content">) {
  return (
    <main className="mx-auto w-full max-w-2xl flex-1 px-6 py-10">
      <h1 className="font-display text-3xl font-semibold">Report a listing or conversation</h1>
      <p className="mt-2 text-sm text-bone-muted">
        Use this for stolen or leaked code, listings that misrepresent a repo, scams or harassment. An admin reviews every report and can take a listing down.
      </p>
      <Suspense fallback={null}>
        <ReportForm searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

async function ReportForm({ searchParams }: Pick<PageProps<"/report-content">, "searchParams">) {
  const sp = await searchParams;
  if (sp.sent === "1") {
    return (
      <p role="status" className="mt-6 rounded border border-revive/40 bg-revive/10 p-3 text-sm">
        Thanks. Your report was sent to the admins.
      </p>
    );
  }
  const listing = typeof sp.listing === "string" && UUID.test(sp.listing) ? sp.listing : null;
  const thread = typeof sp.thread === "string" && UUID.test(sp.thread) ? sp.thread : null;
  const error = typeof sp.error === "string" ? sp.error.slice(0, 200) : null;
  if (!listing && !thread) {
    return <p className="mt-6 text-sm">Open the listing or conversation you want to report and use its &quot;Report&quot; link.</p>;
  }
  const input = "rounded-md border border-bone-muted/40 bg-slate px-3 py-2 text-sm";
  return (
    <form action={submitReportAction} className="mt-6 flex flex-col gap-3">
      <input type="hidden" name="targetType" value={listing ? "listing" : "thread"} />
      <input type="hidden" name="targetId" value={listing ?? thread ?? ""} />
      <label htmlFor="reason" className="text-sm font-medium">
        Reason
      </label>
      <select id="reason" name="reason" required className={input}>
        <option value="stolen-code">The seller doesn&apos;t own this code</option>
        <option value="leaked-proprietary-code">Leaked proprietary code</option>
        <option value="misleading">Misleading description</option>
        <option value="spam-or-scam">Spam or scam</option>
        <option value="harassment">Harassment</option>
        <option value="other">Other</option>
      </select>
      <label htmlFor="details" className="text-sm font-medium">
        Details
      </label>
      <textarea id="details" name="details" rows={5} required minLength={10} maxLength={3000} className={input} />
      <label htmlFor="email" className="text-sm font-medium">
        Your email <span className="font-normal text-bone-muted">(optional, if you&apos;re not signed in)</span>
      </label>
      <input id="email" name="email" type="email" className={input} />
      <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
        <label htmlFor="website">Website</label>
        <input id="website" name="website" tabIndex={-1} autoComplete="off" />
      </div>
      {error && (
        <p role="alert" className="text-sm text-amber">
          {error}
        </p>
      )}
      <SubmitButton pendingLabel="Sending…" className="self-start rounded-md bg-amber px-5 py-2.5 font-medium text-slate">
        Send report
      </SubmitButton>
    </form>
  );
}
