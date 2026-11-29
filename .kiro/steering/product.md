---
inclusion: always
---

# Product: Graveyard Broker

Graveyard Broker scans an abandoned public GitHub repo and tells its owner whether to revive, sell or archive it. It lists what blocks a sale, drafts a listing, publishes a listing page, and tracks buyer inquiries.

Built for Kiroween 2026 (Resurrection category). Deadline: 4 December 2026, 22:00 UTC.

## Users

- **Owner (primary):** a developer with 3 to 30 dormant public repos and no time to evaluate them.
- **Buyer (secondary):** a developer, agency or founder who wants an honest view of a repo's condition before paying.

## What it is not

- Not escrow or payments. Checkout is test mode only.
- Not an outreach bot. It drafts messages; the owner sends them.
- Not legal or valuation advice.

## Honesty rules (apply to all code, copy and AI output)

- Show value as a range with the factors that moved it. Never show a single price. Label it "an estimate, not an appraisal".
- Every report states what was checked and what was not, and says when the repo was sampled.
- Every claim links to the file, line or dependency it came from. AI sentences without a valid evidence id are dropped.
- A leaked key is always reported as "rotate this key". Removing it from history does not make it safe.
- Listings mention known blockers. Hiding them misleads buyers.
- No promises about price, traffic, revenue or users. No hype words.

## Copy style

Plain and specific: "3 fixes before this can sell", not "Your code needs love". Dry and honest tone. Halloween touches frame the data; they never replace it.

## Must-ship loop (never cut)

Scan, verdict, fix list, listing draft, public listing page, inquiry form, tracker.

Cut order if time runs short: stretch items, then checkout, then the dashboard.
