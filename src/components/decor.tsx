import type { SVGProps } from "react";

// Halloween touches for Kiroween (v0.11.0). Line-art to match the lucide icon
// set, used only as faint decoration so the site stays usable after the event.

export function PumpkinIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 64 64" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
      <path d="M32 16c0-5 2-8 6-10" />
      <path d="M38 9c4-2 8-1 10 2" />
      <path d="M32 18c-6-4-18-3-23 6-5 9-4 22 4 28 6 5 14 5 19 1 5 4 13 4 19-1 8-6 9-19 4-28-5-9-17-10-23-6z" />
      <path d="M32 18c-4 4-6 12-6 18s2 13 6 17" />
      <path d="M32 18c4 4 6 12 6 18s-2 13-6 17" />
      <path d="M22 34l4 3-4 2" />
      <path d="M42 34l-4 3 4 2" />
      <path d="M24 45c3 2 13 2 16 0" />
    </svg>
  );
}

export function TombstoneIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
      <path d="M6 21V10a6 6 0 0 1 12 0v11" />
      <path d="M4 21h16" />
      <path d="M12 8v6" />
      <path d="M9.5 10.5h5" />
    </svg>
  );
}

// Fixed, low-opacity pumpkins behind every page. Hidden from assistive tech,
// never clickable, and the float stops under reduced motion.
const PUMPKINS = [
  { className: "left-[4%] top-[18%] h-24 w-24 rotate-[-12deg]", delay: "0s" },
  { className: "right-[6%] top-[46%] h-32 w-32 rotate-[10deg]", delay: "-3s" },
  { className: "left-[12%] bottom-[8%] h-16 w-16 rotate-[6deg] hidden md:block", delay: "-6s" },
  { className: "right-[28%] top-[8%] h-12 w-12 rotate-[-4deg] hidden lg:block", delay: "-9s" },
];

export function BackgroundDecor() {
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      {PUMPKINS.map((p, i) => (
        <PumpkinIcon key={i} className={`pumpkin-float absolute text-amber opacity-[0.06] ${p.className}`} style={{ animationDelay: p.delay }} />
      ))}
    </div>
  );
}
