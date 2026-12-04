import { Archive, Circle, CircleDot, Flame, OctagonAlert, Sprout, TriangleAlert, type LucideIcon } from "lucide-react";
import type { Confidence, Severity, Verdict } from "@/lib/scanner/types";

// FR-20: verdicts and severities always show an icon and a word, never colour alone.

const VERDICT: Record<Verdict, { label: string; Icon: LucideIcon; className: string }> = {
  revive: { label: "Revive", Icon: Sprout, className: "border-revive/40 bg-revive/10 text-revive" },
  sell: { label: "Sell", Icon: Flame, className: "border-sell/40 bg-sell/10 text-sell" },
  archive: { label: "Archive", Icon: Archive, className: "border-archive/40 bg-archive/10 text-archive" },
};

export function VerdictBadge({ verdict, size = "md" }: { verdict: Verdict; size?: "md" | "lg" }) {
  const v = VERDICT[verdict];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border font-semibold ${v.className} ${
        size === "lg" ? "px-4 py-1.5 text-base" : "px-2.5 py-0.5 text-xs"
      }`}
    >
      <v.Icon aria-hidden="true" className={size === "lg" ? "h-4 w-4" : "h-3.5 w-3.5"} strokeWidth={2.25} />
      {v.label}
    </span>
  );
}

const SEVERITY: Record<Severity, { label: string; Icon: LucideIcon; className: string }> = {
  blocker: { label: "Blocker", Icon: OctagonAlert, className: "bg-red-500/10 text-red-300 border-red-400/30" },
  high: { label: "High", Icon: TriangleAlert, className: "bg-amber/10 text-amber border-amber/30" },
  medium: { label: "Medium", Icon: CircleDot, className: "bg-bone/5 text-bone border-bone/20" },
  low: { label: "Low", Icon: Circle, className: "bg-transparent text-bone-muted border-bone-muted/25" },
};

export function SeverityBadge({ severity }: { severity: Severity }) {
  const s = SEVERITY[severity];
  return (
    <span className={`inline-flex shrink-0 items-center gap-1 rounded-md border px-1.5 py-0.5 text-xs font-medium ${s.className}`}>
      <s.Icon aria-hidden="true" className="h-3 w-3" strokeWidth={2.5} />
      {s.label}
    </span>
  );
}

export function ConfidenceLabel({ confidence }: { confidence: Confidence }) {
  const label = { high: "High confidence", medium: "Medium confidence", low: "Low confidence" }[confidence];
  return <span className="text-sm text-bone-muted">{label}</span>;
}
