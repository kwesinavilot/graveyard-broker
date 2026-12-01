import type { Confidence, Severity, Verdict } from "@/lib/scanner/types";

// FR-20: verdicts and severities always show an icon and a word, never colour alone.

const VERDICT: Record<Verdict, { label: string; icon: string; className: string }> = {
  revive: { label: "Revive", icon: "🌱", className: "border-revive/60 text-revive" },
  sell: { label: "Sell", icon: "🕯️", className: "border-sell/60 text-sell" },
  archive: { label: "Archive", icon: "🪦", className: "border-archive/60 text-archive" },
};

export function VerdictBadge({ verdict, size = "md" }: { verdict: Verdict; size?: "md" | "lg" }) {
  const v = VERDICT[verdict];
  return (
    <span
      className={`inline-flex items-center gap-2 rounded-full border font-semibold ${v.className} ${
        size === "lg" ? "px-4 py-1.5 text-lg" : "px-3 py-0.5 text-sm"
      }`}
    >
      <span aria-hidden="true">{v.icon}</span>
      {v.label}
    </span>
  );
}

const SEVERITY: Record<Severity, { label: string; icon: string; className: string }> = {
  blocker: { label: "Blocker", icon: "⛔", className: "bg-red-400/15 text-red-300 border-red-400/40" },
  high: { label: "High", icon: "▲", className: "bg-amber/15 text-amber border-amber/40" },
  medium: { label: "Medium", icon: "●", className: "bg-bone/10 text-bone border-bone/30" },
  low: { label: "Low", icon: "○", className: "bg-transparent text-bone-muted border-bone-muted/30" },
};

export function SeverityBadge({ severity }: { severity: Severity }) {
  const s = SEVERITY[severity];
  return (
    <span className={`inline-flex shrink-0 items-center gap-1 rounded border px-2 py-0.5 text-xs font-medium ${s.className}`}>
      <span aria-hidden="true">{s.icon}</span>
      {s.label}
    </span>
  );
}

export function ConfidenceLabel({ confidence }: { confidence: Confidence }) {
  const label = { high: "High confidence", medium: "Medium confidence", low: "Low confidence" }[confidence];
  return <span className="text-sm text-bone-muted">{label}</span>;
}
