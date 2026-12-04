---
inclusion: fileMatch
fileMatchPattern: "src/app/**/*.{tsx,css}"
---

# Design

A tidy graveyard with a business-like core. Playful touches (tombstones, candles, a ghost mascot) frame serious data.

## Tokens (defined in `src/app/globals.css`)

- Background `slate` (#0b0d12), raised surfaces `slate-raised`, text `bone` (cool grey-white), secondary text `bone-muted`.
- One action accent: `amber` (pumpkin orange, #ff8a3d).
- Verdicts: Revive `revive` (green), Sell `sell` (amber), Archive `archive` (cool grey). Every verdict also shows an icon and a word. Never rely on colour alone.
- Type: `font-display` (Fraunces) for headings, `font-sans` (Inter) for body, `font-mono` (JetBrains Mono) for file paths and code.

## Icons and decoration (v0.11.0)

- Use `lucide-react` line icons, never emoji. Custom line-art lives in `components/decor.tsx` (`PumpkinIcon`, `TombstoneIcon`).
- Halloween touches stay faint: background pumpkins at about 6% opacity, `aria-hidden`, no pointer events, no motion under reduced motion. The site must read as a normal product without them.

## Components

- Repo tombstone card: repo name, epitaph (last commit date), verdict badge, readiness score.
- Signature moments: lantern sweep during scan, calm tombstone update on verdict reveal, small "rise" when a fix is ticked off.

## Loading and motion

- Wrap request-time content in `<Reveal label=… fallback={<…Skeleton />}>` (`components/skeleton.tsx`), never a bare "Loading…" line. The skeleton should match the shape of the content.
- Submit buttons on server-action forms use `<SubmitButton pendingLabel=…>` (`components/submit-button.tsx`).
- Header and card links use `NavLink` / `PendingLink` (`components/nav-link.tsx`) for active and pending hints.
- Keep motion short (150 to 400 ms). All animation, including view transitions, is removed by reduced motion.

## Accessibility

- Contrast at least 4.5:1. Visible focus rings (global `:focus-visible` style).
- Full keyboard use. Text alternatives for icon-only controls.
- Reduced motion removes all animation (global `prefers-reduced-motion` rule).
- Every screen handles loading, empty, error (rate limit, repo not found, repo private) and offline retry.
