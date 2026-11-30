import type { Metadata } from "next";
import Link from "next/link";
import { ReportView } from "@/components/report-view";
import { sampleStoredScan } from "@/lib/sample";

export const metadata: Metadata = { title: "Sample report · Graveyard Broker" };

export default function SamplePage() {
  const stored = sampleStoredScan();
  return (
    <main className="mx-auto w-full max-w-4xl flex-1 px-6 py-10">
      <p className="mb-6 rounded border border-bone-muted/25 bg-slate-raised p-3 text-sm text-bone-muted">
        This is a sample report for a fictional repo, produced by the real scanner and verdict rules. The key it finds is
        AWS&apos;s published example key, not a real one.
      </p>
      <ReportView
        stored={stored}
        actions={
          <Link href="/" className="rounded-md bg-amber px-5 py-2.5 font-medium text-slate">
            Scan your own repo
          </Link>
        }
      />
    </main>
  );
}
