import { Suspense, ViewTransition, type ReactNode } from "react";

// Loading placeholders and the Suspense "reveal" from the Next.js view
// transitions guide: the skeleton slides down and out, content slides up and in.
// Reduced motion turns both into an instant swap (globals.css).

export function Bone({ className = "" }: { className?: string }) {
  return <span aria-hidden="true" className={`skeleton block rounded ${className}`} />;
}

/** Suspense boundary that animates from a skeleton to the content. */
export function Reveal({ fallback, label, children }: { fallback: ReactNode; label: string; children: ReactNode }) {
  return (
    <Suspense
      fallback={
        <ViewTransition exit="slide-down" default="none">
          <div role="status" aria-live="polite">
            <span className="sr-only">{label}</span>
            {fallback}
          </div>
        </ViewTransition>
      }
    >
      <ViewTransition enter="slide-up" default="none">
        <div>{children}</div>
      </ViewTransition>
    </Suspense>
  );
}

export function CardGridSkeleton({ count = 6, tombstone = false }: { count?: number; tombstone?: boolean }) {
  return (
    <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: count }, (_, i) => (
        <div
          key={i}
          className={`flex flex-col items-center gap-3 border border-bone-muted/15 bg-slate-raised px-5 pb-6 pt-8 ${tombstone ? "rounded-t-[4rem]" : "rounded-lg"}`}
        >
          <Bone className="h-5 w-2/3" />
          <Bone className="h-3 w-1/2" />
          <Bone className="h-6 w-20 rounded-full" />
          <Bone className="h-3 w-3/4" />
          <Bone className="h-3 w-1/3" />
        </div>
      ))}
    </div>
  );
}

export function ListSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className="flex flex-col divide-y divide-bone-muted/10 rounded-lg border border-bone-muted/15">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-center gap-3 p-4">
          <Bone className="h-5 w-16" />
          <Bone className="h-4 flex-1" />
          <Bone className="h-3 w-20" />
        </div>
      ))}
    </div>
  );
}

export function ReportSkeleton() {
  return (
    <div className="flex flex-col gap-10">
      <div className="flex flex-col items-center gap-4 rounded-t-[3rem] border border-bone-muted/15 bg-slate-raised px-6 pb-8 pt-10">
        <Bone className="h-3 w-64" />
        <Bone className="h-8 w-28 rounded-full" />
        <Bone className="h-8 w-80 max-w-full" />
        <div className="mt-2 flex gap-8">
          <Bone className="h-10 w-20" />
          <Bone className="h-10 w-40" />
          <Bone className="h-10 w-28" />
        </div>
      </div>
      <div className="flex flex-col gap-3">
        <Bone className="h-6 w-72" />
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="flex gap-3 rounded-lg border border-bone-muted/15 bg-slate-raised p-4">
            <Bone className="h-5 w-16" />
            <div className="flex flex-1 flex-col gap-2">
              <Bone className="h-4 w-2/3" />
              <Bone className="h-3 w-1/3" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function FormSkeleton({ fields = 4 }: { fields?: number }) {
  return (
    <div className="flex flex-col gap-5 rounded-lg border border-bone-muted/15 bg-slate-raised p-5">
      {Array.from({ length: fields }, (_, i) => (
        <div key={i} className="flex flex-col gap-2">
          <Bone className="h-3 w-24" />
          <Bone className="h-10 w-full" />
        </div>
      ))}
      <Bone className="h-10 w-28" />
    </div>
  );
}

export function BoardSkeleton() {
  return (
    <div className="grid gap-4 md:grid-cols-5">
      {Array.from({ length: 5 }, (_, c) => (
        <div key={c} className="flex min-h-48 flex-col gap-3 rounded-lg border border-bone-muted/15 bg-slate-raised/50 p-3">
          <Bone className="h-4 w-20" />
          {Array.from({ length: c % 3 === 0 ? 2 : 1 }, (_, i) => (
            <div key={i} className="flex flex-col gap-2 rounded-md border border-bone-muted/15 bg-slate p-3">
              <Bone className="h-4 w-3/4" />
              <Bone className="h-3 w-1/2" />
              <Bone className="h-6 w-full" />
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

export function ThreadSkeleton() {
  return (
    <div className="flex flex-col gap-3 rounded-lg border border-bone-muted/15 bg-slate-raised p-4">
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className={`${i % 2 ? "self-end" : "self-start"} w-[55%]`}>
          <Bone className="h-12" />
        </div>
      ))}
    </div>
  );
}
