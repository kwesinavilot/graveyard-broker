import { TombstoneIcon } from "@/components/decor";
import Link from "next/link";
import { version } from "../../package.json";

// Multi-column footer (pattern from Acquire.com).
const COLUMNS: { title: string; links: { label: string; href: string; external?: boolean }[] }[] = [
  {
    title: "Sellers",
    links: [
      { label: "Scan a repo", href: "/#scan" },
      { label: "Import from GitHub", href: "/import" },
      { label: "Sample report", href: "/sample" },
      { label: "Pricing", href: "/#pricing" },
      { label: "Your tracker", href: "/tracker" },
      { label: "Earnings", href: "/earnings" },
    ],
  },
  {
    title: "Buyers",
    links: [
      { label: "Marketplace", href: "/marketplace" },
      { label: "Saved searches", href: "/account" },
      { label: "Messages", href: "/messages" },
      { label: "Report a listing", href: "/report-content" },
    ],
  },
  {
    title: "Legal",
    links: [
      { label: "Terms of Use", href: "/legal/terms-of-use" },
      { label: "Seller Agreement", href: "/legal/seller-agreement" },
      { label: "Buyer Agreement", href: "/legal/buyer-agreement" },
      { label: "Mutual NDA", href: "/legal/mutual-nda" },
      { label: "Privacy Policy", href: "/legal/privacy-policy" },
    ],
  },
  {
    title: "Project",
    links: [
      { label: "Changelog", href: "https://github.com/kwesinavilot/graveyard-broker/blob/main/CHANGELOG.md", external: true },
      { label: "Source on GitHub", href: "https://github.com/kwesinavilot/graveyard-broker", external: true },
    ],
  },
];

export function SiteFooter() {
  return (
    <footer className="border-t border-bone-muted/15 bg-slate-raised/40">
      <div className="mx-auto grid w-full max-w-6xl gap-10 px-6 py-12 md:grid-cols-[1.4fr_repeat(4,1fr)]">
        <div className="flex flex-col gap-3">
          <Link href="/" className="font-display text-lg font-semibold">
            <TombstoneIcon className="mr-1.5 inline h-5 w-5 -translate-y-0.5 text-amber" />Graveyard Broker
          </Link>
          <p className="max-w-xs text-sm text-bone-muted">
            Condition reports, verdicts and listings for abandoned GitHub repos. Built for Kiroween 2026.
          </p>
        </div>
        {COLUMNS.map((col) => (
          <nav key={col.title} aria-label={col.title}>
            <h2 className="text-xs font-semibold uppercase tracking-wide text-bone">{col.title}</h2>
            <ul className="mt-3 flex flex-col gap-2 text-sm text-bone-muted">
              {col.links.map((l) => (
                <li key={l.label}>
                  {l.external ? (
                    <a href={l.href} target="_blank" rel="noopener noreferrer" className="hover:text-amber">
                      {l.label}
                      <span className="sr-only"> (opens in a new tab)</span>
                    </a>
                  ) : (
                    <Link href={l.href} className="hover:text-amber">
                      {l.label}
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>
      <div className="border-t border-bone-muted/10">
        <div className="mx-auto flex w-full max-w-6xl flex-wrap justify-between gap-2 px-6 py-4 text-xs text-bone-muted">
          <span>Reports and value ranges are informational, not legal or financial advice. Graveyard Broker isn&apos;t a party to any sale.</span>
          <span>v{version}</span>
        </div>
      </div>
    </footer>
  );
}
