import Link from "next/link";
import { SeverityBadge, VerdictBadge } from "@/components/verdict-badge";
import { money } from "@/lib/format";
import { sampleStoredScan } from "@/lib/sample";
import { fixList } from "@/lib/verdict";

// Hero visual: the real sample report, produced by the real scanner and rules.
export function ReportPreview() {
  return (
    <div className="relative pb-16 lg:pb-12">
      <ReportCard />
      <OfferCard />
    </div>
  );
}

// Example of the in-app offer UI, layered over the report (pattern from
// Acquire.com's hero). Decorative and clearly labelled as an example.
function OfferCard() {
  return (
    <div
      aria-hidden="true"
      className="absolute -bottom-2 left-0 w-52 rotate-[-2deg] rounded-xl border border-bone-muted/25 bg-slate p-4 shadow-[0_20px_50px_-20px_rgba(0,0,0,0.8)] sm:-left-6 lg:-left-10"
    >
      <div className="flex items-center justify-between">
        <p className="text-[11px] uppercase tracking-wide text-bone-muted">New offer</p>
        <span className="rounded-full border border-bone-muted/30 px-1.5 text-[10px] text-bone-muted">Example</span>
      </div>
      <p className="mt-1 font-display text-xl">$1,200</p>
      <p className="text-xs text-bone-muted">From a buyer · open for 7 days</p>
      <p className="mt-2 text-xs">Includes the domain. Repo transfer within 3 days.</p>
      <div className="mt-3 flex gap-2">
        <span className="rounded bg-revive/20 px-2.5 py-1 text-xs font-medium text-revive">Accept</span>
        <span className="rounded border border-bone-muted/30 px-2.5 py-1 text-xs">Decline</span>
      </div>
    </div>
  );
}

function ReportCard() {
  const { report, verdict, range } = sampleStoredScan();
  const fixes = fixList(report.findings).slice(0, 3);
  return (
    <Link
      href="/sample"
      aria-label="Open the full sample report"
      className="lift group relative block rounded-t-[3rem] border border-bone-muted/20 bg-slate-raised px-5 pb-5 pt-7 text-left shadow-[0_30px_80px_-40px_rgba(255,138,61,0.45)] hover:border-amber"
    >
      <p className="text-center font-mono text-[11px] text-bone-muted">{report.repo.fullName} · last push 2 years ago</p>
      <div className="mt-4 flex flex-col items-center gap-3 text-center">
        <VerdictBadge verdict={verdict.verdict} />
        <p className="font-display text-lg font-semibold leading-snug">{verdict.reason}</p>
      </div>
      <dl className="mt-5 grid grid-cols-2 gap-3 text-center">
        <div className="rounded-md bg-slate p-3">
          <dt className="text-[11px] text-bone-muted">Readiness</dt>
          <dd className="font-display text-xl">
            {verdict.score.total}
            <span className="text-sm text-bone-muted">/100</span>
          </dd>
        </div>
        <div className="rounded-md bg-slate p-3">
          <dt className="text-[11px] text-bone-muted">Estimated range</dt>
          <dd className="font-display text-base leading-7">
            {money(range.low)}–{money(range.high)}
          </dd>
        </div>
      </dl>
      <p className="mt-5 text-xs font-medium uppercase tracking-wide text-bone-muted">Fix first</p>
      <ol className="mt-2 flex flex-col gap-2">
        {fixes.map((f) => (
          <li key={f.id} className="flex items-start gap-2 rounded-md border border-bone-muted/10 bg-slate px-3 py-2 text-sm">
            <SeverityBadge severity={f.severity} />
            <span className="min-w-0">
              <span className="block truncate">{f.title}</span>
              {f.evidence.path && (
                <span className="block truncate font-mono text-[11px] text-bone-muted">
                  {f.evidence.path}
                  {f.evidence.line ? `:${f.evidence.line}` : ""}
                </span>
              )}
            </span>
          </li>
        ))}
      </ol>
      <p className="mt-4 text-center text-xs text-amber group-hover:underline">See the full sample report →</p>
      <span className="absolute -top-3 right-6 rounded-full border border-amber/40 bg-slate px-2 py-0.5 text-[10px] uppercase tracking-wide text-amber">
        Sample
      </span>
    </Link>
  );
}
