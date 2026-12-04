import Link from "next/link";
import { SeverityBadge, VerdictBadge } from "@/components/verdict-badge";
import { money } from "@/lib/format";
import { sampleStoredScan } from "@/lib/sample";
import { fixList } from "@/lib/verdict";

// Hero visual: the real sample report, produced by the real scanner and rules.
export function ReportPreview() {
  const { report, verdict, range } = sampleStoredScan();
  const fixes = fixList(report.findings).slice(0, 3);
  return (
    <Link
      href="/sample"
      aria-label="Open the full sample report"
      className="lift group relative block rounded-t-[4rem] border border-bone-muted/25 bg-slate-raised px-6 pb-6 pt-9 text-left shadow-[0_30px_80px_-40px_rgba(240,164,58,0.45)] hover:border-amber"
    >
      <p className="text-center font-mono text-[11px] text-bone-muted">{report.repo.fullName} · last push 2 years ago</p>
      <div className="mt-4 flex flex-col items-center gap-3 text-center">
        <VerdictBadge verdict={verdict.verdict} size="lg" />
        <p className="font-display text-2xl font-semibold">{verdict.reason}</p>
      </div>
      <dl className="mt-5 grid grid-cols-2 gap-3 text-center">
        <div className="rounded-md bg-slate p-3">
          <dt className="text-[11px] text-bone-muted">Readiness</dt>
          <dd className="font-display text-2xl">
            {verdict.score.total}
            <span className="text-sm text-bone-muted">/100</span>
          </dd>
        </div>
        <div className="rounded-md bg-slate p-3">
          <dt className="text-[11px] text-bone-muted">Estimated range</dt>
          <dd className="font-display text-lg leading-8">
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
