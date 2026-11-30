---
inclusion: fileMatch
fileMatchPattern: "src/app/**/*.{tsx,css}"
---

# Design

A tidy graveyard with a business-like core. Playful touches (tombstones, candles, a ghost mascot) frame serious data.

## Tokens (defined in `src/app/globals.css`)

- Background `slate`, raised surfaces `slate-raised`, text `bone`, secondary text `bone-muted`.
- One action accent: `amber` (candle).
- Verdicts: Revive `revive` (green), Sell `sell` (amber), Archive `archive` (cool grey). Every verdict also shows an icon and a word. Never rely on colour alone.
- Type: `font-display` (Fraunces) for headings, `font-sans` (Inter) for body, `font-mono` (JetBrains Mono) for file paths and code.

## Components

- Repo tombstone card: repo name, epitaph (last commit date), verdict badge, readiness score.
- Signature moments: lantern sweep during scan, calm tombstone update on verdict reveal, small "rise" when a fix is ticked off.

## Accessibility

- Contrast at least 4.5:1. Visible focus rings (global `:focus-visible` style).
- Full keyboard use. Text alternatives for icon-only controls.
- Reduced motion removes all animation (global `prefers-reduced-motion` rule).
- Every screen handles loading, empty, error (rate limit, repo not found, repo private) and offline retry.
