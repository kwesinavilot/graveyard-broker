import type { CSSProperties } from "react";

// Kiroween easter egg (v0.13.0): cartoon pumpkins that roll and bounce along
// the bottom edge of the landing hero. Pure CSS animation, no JavaScript.
// Decorative only: hidden from screen readers, never clickable, kept below
// the text, and still (resting in a row) under reduced motion.

function CartoonPumpkin({ face }: { face: "grin" | "o" | "wink" }) {
  return (
    <svg viewBox="0 0 64 60" className="pumpkin-face h-full w-full overflow-visible" aria-hidden="true">
      <defs>
        <radialGradient id="pk-body" cx="38%" cy="32%" r="75%">
          <stop offset="0%" stopColor="#ffb066" />
          <stop offset="55%" stopColor="#ff8a3d" />
          <stop offset="100%" stopColor="#c2521a" />
        </radialGradient>
        <radialGradient id="pk-glow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#fff3b0" />
          <stop offset="100%" stopColor="#ffc93c" />
        </radialGradient>
      </defs>
      {/* stem and leaf */}
      <path d="M30 12c-1-5 0-9 4-11l3 2c-3 2-3 5-2 9z" fill="#3f7d3a" />
      <path d="M35 6c5-4 11-3 13 0-4 2-8 3-13 0z" fill="#5aa64f" />
      {/* body: four lobes */}
      <ellipse cx="18" cy="36" rx="15" ry="20" fill="url(#pk-body)" />
      <ellipse cx="46" cy="36" rx="15" ry="20" fill="url(#pk-body)" />
      <ellipse cx="25" cy="35" rx="13" ry="22" fill="url(#pk-body)" />
      <ellipse cx="39" cy="35" rx="13" ry="22" fill="url(#pk-body)" />
      <path d="M32 14c-3 6-4 14-4 21s1 15 4 21M32 14c3 6 4 14 4 21s-1 15-4 21" stroke="#c2521a" strokeOpacity="0.45" strokeWidth="1.5" fill="none" />
      <ellipse cx="22" cy="24" rx="5" ry="3" fill="#fff" opacity="0.18" />
      {/* glowing face */}
      <g className="pumpkin-glow" fill="url(#pk-glow)">
        {face === "wink" ? (
          <path d="M17 31q4-3 8 0" stroke="#ffc93c" strokeWidth="2.5" strokeLinecap="round" fill="none" />
        ) : (
          <path d="M16 33l5-7 5 7z" />
        )}
        <path d="M38 33l5-7 5 7z" />
        {face === "o" ? (
          <ellipse cx="32" cy="44" rx="5" ry="6" />
        ) : (
          <path d="M18 41q14 11 28 0l-3 1-2 3-3-2-3 3-3-3-3 2-2-3z" />
        )}
      </g>
    </svg>
  );
}

interface Runner {
  x: string; // resting position (also used without motion)
  size: number;
  run: number; // seconds to cross the screen
  hop: number; // seconds per bounce
  height: number; // px
  spin: string;
  delay: string;
  dir: "right" | "left";
  face: "grin" | "o" | "wink";
  mobile?: boolean;
}

const RUNNERS: Runner[] = [
  { x: "8%", size: 54, run: 19, hop: 0.9, height: 46, spin: "8deg", delay: "-2s", dir: "right", face: "grin", mobile: true },
  { x: "30%", size: 38, run: 14, hop: 0.62, height: 30, spin: "-14deg", delay: "-9s", dir: "right", face: "o" },
  { x: "52%", size: 64, run: 25, hop: 1.15, height: 58, spin: "6deg", delay: "-15s", dir: "left", face: "wink", mobile: true },
  { x: "70%", size: 30, run: 11, hop: 0.5, height: 22, spin: "-20deg", delay: "-4s", dir: "left", face: "grin" },
  { x: "88%", size: 44, run: 17, hop: 0.78, height: 38, spin: "12deg", delay: "-12s", dir: "right", face: "o", mobile: true },
];

export function RunningPumpkins() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-40 overflow-hidden">
      {/* ground line */}
      <div className="absolute inset-x-0 bottom-4 h-px bg-gradient-to-r from-transparent via-amber/25 to-transparent" />
      {RUNNERS.map((r, i) => (
        <div
          key={i}
          data-dir={r.dir}
          className={`pumpkin-run absolute bottom-4 ${r.mobile ? "" : "hidden md:block"}`}
          style={
            {
              "--x": r.x,
              "--run": `${r.run}s`,
              "--hop": `${r.hop}s`,
              "--height": `${r.height}px`,
              "--spin": r.spin,
              "--delay": r.delay,
              width: r.size,
              height: r.size,
            } as CSSProperties
          }
        >
          <div className="pumpkin-shadow absolute -bottom-1 left-1/2 h-2 w-[80%] -translate-x-1/2 rounded-full bg-black/60 blur-[2px]" />
          <div className="pumpkin-bounce h-full w-full">
            <div className="pumpkin-squash h-full w-full drop-shadow-[0_0_10px_rgba(255,138,61,0.35)]">
              <CartoonPumpkin face={r.face} />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
