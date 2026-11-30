import type { ReactNode } from "react";
import { money } from "@/lib/format";
import { githubBlobUrl, relativeDays } from "@/lib/format";
import { licensePrUrl } from "@/lib/license-fix";
import type { StoredScan } from "@/lib/scan-service";
import type { Finding, Severity } from "@/lib/scanner/types";
import { fixList, WEIGHTS } from "@/lib/verdict";
import { ConfidenceLabel, SeverityBadge, VerdictBadge } from "./verdict-badge";

const BUCKET_LABELS: Record<keyof typeof WEIGHTS, string> = {
  security: "Security and secrets",
  license: "License clarity",
  dependencies: "Dependency health",
  docs: "Documentation and setup",
  tests: "Tests and CI",
  activity: "Activity and traction",
};

const SEVERITY_ORDER: Severity[] = ["blocker", "high", "medium", "low"];

export interface ReportViewProps {
  stored: StoredScan;
  /** Plain-language explanations from the listing draft, by finding id. */
  explanations?: Record<string, string>;
  verdictReason?: string | null;
  /** Renders a tick-off control per fix (owner only). */
  renderFixControl?: (finding: Finding) => ReactNode;
  resolved?: Set<string>;
  actions?: ReactNode;
  fromCache?: boolean;
}

function Evidence({ f, fullName, sha }: { f: Finding; fullName: string; sha: string }) {
  if (!f.evidence.path) return <span className="font-mono text-xs text-bone-muted">rule: {f.evidence.rule}</span>;
  return (
    <a
      href={githubBlobUrl(fullName, sha, f.evidence.path, f.evidence.line)}
      className="font-mono text-xs text-bone-muted underline decoration-bone-muted/40 hover:text-amber"
      target="_blank"
      rel="noopener noreferrer"
    >
      {f.evidence.path}
      {f.evidence.line ? `:${f.evidence.line}` : ""} · {f.evidence.rule}
      <span className="sr-only"> (opens GitHub in a new tab)</span>
    </a>
  );
}

export function ReportView({ stored, explanations = {}, verdictReason, renderFixControl, resolved, actions, fromCache }: ReportViewProps) {
  const { report, verdict, range } = stored;
  const { repo } = report;
  const fixes = fixList(report.findings);
  const blockers = report.findings.filter((f) => f.severity === "blocker").length;
  const missingLicense = report.findings.some((f) => f.evidence.rule === "missing-license");

  return (
    <div className="flex flex-col gap-10">
      {/* Verdict banner: the tombstone */}
      <section aria-labelledby="verdict-heading" className="tombstone-reveal rounded-t-[3rem] border border-bone-muted/25 bg-slate-raised px-6 pb-8 pt-10 text-center sm:px-12">
        <p className="font-mono text-xs text-bone-muted">
          <a href={repo.url} className="hover:text-amber" target="_blank" rel="noopener noreferrer">
            {repo.fullName}
          </a>{" "}
          · commit {repo.commitSha.slice(0, 7)} · last push {relativeDays(report.hygiene.daysSinceLastPush)}
        </p>
        <h1 id="verdict-heading" className="mt-4 flex flex-col items-center gap-4">
          <span className="sr-only">Verdict:</span>
          <VerdictBadge verdict={verdict.verdict} size="lg" />
          <span className="font-display text-3xl font-semibold">{verdict.reason}</span>
        </h1>
        {verdictReason && <p className="mx-auto mt-3 max-w-xl text-bone-muted">{verdictReason}</p>}
        <div className="mt-6 flex flex-wrap items-center justify-center gap-x-8 gap-y-3">
          <div>
            <p className="font-display text-4xl font-semibold">{verdict.score.total}<span className="text-lg text-bone-muted">/100</span></p>
            <p className="text-xs text-bone-muted">Readiness score{verdict.score.capped ? " (capped at 59 by a blocker)" : ""}</p>
          </div>
          <div>
            <p className="font-display text-2xl font-semibold">{money(range.low)} to {money(range.high)}</p>
            <p className="text-xs text-bone-muted">An estimate, not an appraisal</p>
          </div>
          <div className="text-left">
            <ConfidenceLabel confidence={verdict.confidence} />
            <p className="max-w-56 text-xs text-bone-muted">{verdict.confidenceReason}</p>
          </div>
        </div>
        {fromCache && <p className="mt-4 text-xs text-bone-muted">This commit was scanned before, so this report was free and instant.</p>}
        {actions && <div className="mt-6 flex flex-wrap justify-center gap-3">{actions}</div>}
      </section>

      {/* Fix list */}
      <section aria-labelledby="fixes-heading" className="flex flex-col gap-4">
        <div>
          <h2 id="fixes-heading" className="font-display text-2xl font-semibold">
            {verdict.fixesBeforeSale > 0
              ? `${verdict.fixesBeforeSale} ${verdict.fixesBeforeSale === 1 ? "fix" : "fixes"} before this can sell`
              : "Fix list"}
          </h2>
          <p className="text-sm text-bone-muted">Ordered by how much each one affects sale readiness.{blockers > 0 && " Blockers come first: the repo can't be sold until they're fixed."}</p>
        </div>
        {fixes.length === 0 ? (
          <p className="text-bone-muted">The scan found nothing to fix.</p>
        ) : (
          <ol className="flex flex-col gap-3">
            {fixes.map((f, i) => {
              const done = resolved?.has(f.id);
              return (
                <li key={f.id} className={`rounded-lg border border-bone-muted/15 bg-slate-raised p-4 ${done ? "fix-rise opacity-70" : ""}`}>
                  <div className="flex flex-wrap items-start gap-3">
                    <span className="font-mono text-xs text-bone-muted">{i + 1}.</span>
                    <SeverityBadge severity={f.severity} />
                    <div className="min-w-0 flex-1">
                      <p className={`font-medium ${done ? "line-through" : ""}`}>{f.title}</p>
                      <Evidence f={f} fullName={repo.fullName} sha={repo.commitSha} />
                      {explanations[f.id] && <p className="mt-2 text-sm text-bone">{explanations[f.id]}</p>}
                      <p className="mt-2 text-sm text-bone-muted">
                        <span className="font-medium text-bone">Fix ({f.effort} effort): </span>
                        {f.fix}
                      </p>
                      {f.evidence.rule === "missing-license" && (
                        <a
                          href={licensePrUrl(repo.fullName, repo.defaultBranch, repo.owner, new Date(report.scannedAt).getUTCFullYear())}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="mt-2 inline-block text-sm text-amber underline"
                        >
                          Open a pull request that adds an MIT license on GitHub
                          <span className="sr-only"> (opens GitHub in a new tab)</span>
                        </a>
                      )}
                    </div>
                    {renderFixControl?.(f)}
                  </div>
                </li>
              );
            })}
          </ol>
        )}
        {missingLicense && (
          <p className="text-xs text-bone-muted">
            The pull request link opens GitHub with a prefilled MIT license. You review it and choose &quot;Create a new branch and start a pull request&quot;. Graveyard Broker never writes to your repo.
          </p>
        )}
      </section>

      {/* Score and value */}
      <section aria-labelledby="score-heading" className="grid gap-6 md:grid-cols-2">
        <div className="rounded-lg border border-bone-muted/15 bg-slate-raised p-5">
          <h2 id="score-heading" className="font-display text-xl font-semibold">Readiness score</h2>
          <dl className="mt-4 flex flex-col gap-3">
            {(Object.keys(WEIGHTS) as (keyof typeof WEIGHTS)[]).map((b) => {
              const s = verdict.score.buckets[b];
              const pct = Math.round((s.score / s.max) * 100);
              return (
                <div key={b}>
                  <div className="flex justify-between text-sm">
                    <dt>{BUCKET_LABELS[b]}</dt>
                    <dd className="font-mono">
                      {s.score}/{s.max}
                    </dd>
                  </div>
                  <div className="mt-1 h-1.5 rounded-full bg-bone-muted/15" aria-hidden="true">
                    <div className="h-1.5 rounded-full bg-amber" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </dl>
          <p className="mt-4 text-xs text-bone-muted">Any Blocker caps the total at 59 until it is fixed.</p>
        </div>
        <div className="rounded-lg border border-bone-muted/15 bg-slate-raised p-5">
          <h2 className="font-display text-xl font-semibold">Value range</h2>
          <p className="mt-2 font-display text-2xl">{money(range.low)} to {money(range.high)}</p>
          <h3 className="mt-4 text-sm font-medium">What moved it most</h3>
          <ul className="mt-2 flex flex-col gap-1 text-sm text-bone-muted">
            {range.factors.map((f) => (
              <li key={f.label}>
                {f.label}: <span className="font-mono text-bone">{f.effect}</span>
              </li>
            ))}
          </ul>
          <h3 className="mt-4 text-sm font-medium">Assumptions</h3>
          <ul className="mt-2 list-disc pl-5 text-xs text-bone-muted">
            {range.assumptions.map((a) => (
              <li key={a}>{a}</li>
            ))}
          </ul>
        </div>
      </section>

      {/* Findings by severity */}
      <section aria-labelledby="findings-heading" className="flex flex-col gap-4">
        <h2 id="findings-heading" className="font-display text-2xl font-semibold">
          Findings ({report.findings.length})
        </h2>
        {SEVERITY_ORDER.map((sev) => {
          const items = report.findings.filter((f) => f.severity === sev);
          if (items.length === 0) return null;
          return (
            <div key={sev}>
              <h3 className="mb-2 flex items-center gap-2 text-sm font-medium">
                <SeverityBadge severity={sev} /> {items.length}
              </h3>
              <ul className="flex flex-col divide-y divide-bone-muted/10 rounded-lg border border-bone-muted/15">
                {items.map((f) => (
                  <li key={f.id} className="flex flex-col gap-1 p-3 text-sm">
                    <span>{f.title}</span>
                    <Evidence f={f} fullName={repo.fullName} sha={repo.commitSha} />
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </section>

      {/* Repo facts and coverage */}
      <section className="grid gap-6 md:grid-cols-2">
        <div className="rounded-lg border border-bone-muted/15 bg-slate-raised p-5 text-sm">
          <h2 className="font-display text-xl font-semibold">The repo</h2>
          <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-2">
            <dt className="text-bone-muted">Stack</dt>
            <dd>{report.stack.join(", ") || "not detected"}</dd>
            <dt className="text-bone-muted">License</dt>
            <dd>{report.license.fileLicense ?? report.license.manifestLicenses[0]?.license ?? "none found"}</dd>
            <dt className="text-bone-muted">Traction</dt>
            <dd>
              {repo.stars} stars, {repo.forks} forks
            </dd>
            <dt className="text-bone-muted">Activity</dt>
            <dd>
              Last push {relativeDays(report.hygiene.daysSinceLastPush)}, {report.hygiene.recentCommits} commits in 90 days
            </dd>
            <dt className="text-bone-muted">Dependencies</dt>
            <dd>
              {report.dependencies.total} direct, {report.dependencies.outdated} a major behind, {report.dependencies.vulnerable} vulnerable
            </dd>
            <dt className="text-bone-muted">Tests / CI</dt>
            <dd>
              {report.hygiene.tests.present ? "Tests found" : "No tests"} / {report.hygiene.ci.present ? "CI found" : "No CI"}
            </dd>
          </dl>
        </div>
        <div className="rounded-lg border border-bone-muted/15 bg-slate-raised p-5 text-sm">
          <h2 className="font-display text-xl font-semibold">What was checked</h2>
          <p className="mt-1 text-xs text-bone-muted">
            Read {report.coverage.filesRead} of {report.coverage.eligibleFiles} text files ({report.coverage.filesInTree} files in total)
            {report.coverage.sampled ? ". The repo was sampled." : "."}
          </p>
          <ul className="mt-3 flex flex-col gap-1">
            {report.coverage.checked.map((c) => (
              <li key={c}>
                <span aria-hidden="true">✓ </span>
                {c}
              </li>
            ))}
          </ul>
          <h3 className="mt-4 font-medium">Not checked</h3>
          <ul className="mt-2 flex flex-col gap-1 text-bone-muted">
            {report.coverage.notChecked.map((c) => (
              <li key={c}>
                <span aria-hidden="true">✗ </span>
                {c}
              </li>
            ))}
          </ul>
          <p className="mt-4 text-xs text-bone-muted">
            Pattern matching produces false positives and misses. A leaked key is always reported as &quot;rotate this key&quot;, because removing it from history does not make it safe.
          </p>
        </div>
      </section>
    </div>
  );
}
