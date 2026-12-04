# Tasks: Graveyard Broker

Status as of 30 Nov 2026. "Unit" = Vitest file. "E2E" = the HTTP end-to-end run against a real Postgres (not committed; see the PR for its results).

## Core loop

- [x] **FR-01 URL validation.** `src/lib/github/url.ts`. Unit: `url.test.ts`. E2E: non-GitHub and path-trick URLs rejected.
- [x] **FR-02 Fetch tree and contents.** `src/lib/github/client.ts`: full file list from the tree API, `planReads()` picks files by priority within 10,000 files / 48 MB, tarball under 120 MB or 48 parallel raw reads above, 35-second read deadline. 5 GitHub API calls per scan (2 on a cache hit). Unit: `files.test.ts`. E2E: Django read in full (5,641 files, about 3 s), VS Code 6,182 of 20,856 files (6 to 11 s).
- [x] **FR-03 Progress and recovery.** `POST /api/scan` streams NDJSON steps, including live file counts while reading; `app/scan-form.tsx` shows them with the lantern sweep. Rate limit, not found, private, empty and offline errors are shown with a retry; credits are refunded on failure.
- [x] **FR-04 Secrets.** `scanner/secrets.ts`: 17 key-format rules, entropy check on assignments, committed `.env` files. Values are never returned. Unit: 7 tests incl. "value never in finding". E2E: no key-shaped values in stored reports.
- [x] **FR-05 License.** `scanner/license.ts` (LICENSE text and manifest fields, missing, unrecognised, conflicting, copyleft) and dependency license conflicts in `deps.ts`. Unit: 4 tests.
- [x] **FR-06 Dependencies.** `scanner/deps.ts` parses package.json, requirements.txt, pyproject.toml (PEP 621 and Poetry), go.mod, Cargo.toml, composer.json and Gemfile; `deps-intel.ts` queries registries and the OSV batch API (best effort; the report says when a check did not run). Unit: parsing and findings.
- [x] **FR-07 Hygiene.** `scanner/hygiene.ts`: README length, setup and usage sections, tests, CI, inactivity, archived.
- [x] **FR-08 Verdict.** `lib/verdict/index.ts`: weights 30/20/20/15/10/5, Blocker cap 59, rule-based Revive/Sell/Archive, confidence from coverage. Unit: north-star "sell after 3 fixes", cap, revive, archive, confidence.
- [x] **FR-09 Value range.** Score-band lookup times traction, stack and "runs" multipliers; top three factors; labelled "an estimate, not an appraisal"; capped at $6,000. Unit: range, cap.
- [x] **FR-10 Fix list.** `fixList()` orders by impact then effort; owners can tick fixes off. Unit: ordering.
- [x] **FR-11 Listing draft.** `lib/llm/draft.ts` (prompt, evidence-id validation, hype and money-promise filter, template fallback) and `generate.ts` (one interface, token caps, timeout). 1 generation + 3 regenerations. Unit: 7 tests with a mock model, incl. prompt-injection delimiter test. E2E: template fallback path.
- [x] **FR-12 Public listing page.** `/l/[slug]` with summary, condition report, known issues and what was not checked. E2E: live, hides seller email.
- [x] **FR-13 Inquiry form.** Signed-in buyers only, server validation, honeypot, per-account and per-IP limits; starts a thread. E2E: inquiry, honeypot.
- [x] **FR-14 Tracker.** `/tracker` kanban (drag and drop plus a per-card status menu), `/tracker/[id]` with buyer threads and private notes. Auto-moves only on publish and first inquiry. E2E: auto-moves, manual move, notes, access control.
- [x] **FR-16 Ownership notice and unpublish.** Four required confirmations before publish; unpublish; report link on every listing; admin takedown. E2E: refusal without all boxes, takedown.

## Should and could

- [x] **FR-15 Credits.** One free anonymous scan per visitor cookie, IP hash and account; then $10 per scan through the test-mode checkout (`CHECKOUT_MODE=test`). Credit events recorded. E2E: free scan, needs-account, needs-credits, checkout, deduction.
- [x] **FR-17 Graveyard dashboard.** `/graveyard` tombstone grid (latest scan per repo). E2E.
- [x] **FR-18 License fix PR.** Link to GitHub's new-file page prefilled with an MIT LICENSE; the owner opens the PR on GitHub. No write access is requested.
- [x] **FR-19 Scan cache.** Same repo and commit returns the stored report for free. E2E.
- [x] **FR-20 Accessibility.** Icon + word on every verdict and severity, skip link, focus rings, labelled controls, keyboard alternative to drag and drop, system and in-app reduced motion.
- [x] **FR-21 Messaging.** Threads per buyer per listing, 12-second polling while visible, unread counts, report button, plain-text rendering. E2E: reply, unread, polling, access control, escaping.
- [x] **FR-22 Accounts.** Better Auth; GitHub and Google enabled when configured; email verification built but off; role and credits not client-settable; admin via CLI. E2E: sign-up, role and credit defaults.
- [x] **FR-23 Admin model settings.** `/admin`: seven providers, AES-256-GCM encrypted keys shown as last 4 only, model test button, active model. Unit: encryption. E2E: key stored encrypted, model set.

- [x] **FR-24 Email.** `lib/email.ts` (Resend), `email-templates.ts`, `notifications.ts`; `/forgot-password`, `/reset-password`, `/unsubscribe`, `POST /api/email/unsubscribe`; account toggle. Unit: `email.test.ts`. E2E against a fake Resend: verification, reset (once-only, revokes sessions, same response for unknown emails), inquiry and message emails, 15-minute throttle and reset on read, unsubscribe (page and one-click), admin report emails.

- [x] **FR-25 Marketplace.** `lib/marketplace.ts`, `/marketplace`, teaser on `/l/[slug]` for signed-out visitors. Unit: `marketplace.test.ts`. E2E: listing, hidden fields absent from HTML and payload, teaser, search and wildcard escaping, member view and price sorting, takedowns.
- [x] **FR-26 Loading and transitions.** `components/skeleton.tsx` (skeletons + `Reveal` view transition), `submit-button.tsx`, `nav-link.tsx`, motion CSS in `globals.css`. E2E: skeletons stream before content.

- [x] **FR-27 Onboarding (0.5.0).** `/welcome`, `/welcome/categories`, `lib/onboarding.ts`. E2E: seller and buyer paths, `next` handling, unknown categories dropped.
- [x] **FR-28 Categories (0.5.0).** `lib/categories.ts`, `scanner/category.ts`. Unit: `category.test.ts`. E2E: suggestion, edit, filter.
- [x] **FR-29 Offers (0.5.0).** `lib/offers.ts`, offers panel on threads. Unit: `offers-rules.test.ts`. E2E: make, replace, accept (card to Negotiating), counter, decline, expiry, Sold.

- [x] **FR-30 Agreements (0.6.0).** `lib/agreements/` (texts, versions, `requireAgreements`), `/legal/[doc]`, download route, `/account/agreements`. Unit: `agreements.test.ts`. E2E: onboarding, publish and access gates; acceptance records; downloads; 404s.
- [x] **FR-31 Access requests (0.6.0).** `lib/access.ts`, tracker card section, listing page gate. E2E: auto and manual approval, decline, form replay by a declined buyer refused.

- [x] **FR-32 Import (0.7.0).** `/import`, `listUserRepos` in `github/client.ts`. E2E: listing, scanned markers, invalid and unknown users.
- [x] **FR-33 Saved searches (0.7.0).** `lib/saved-searches.ts`, `saved-search-match.ts`. Unit: matching. E2E: save, duplicates, alert only to matching users, no repeat alert, delete.
- [x] **FR-34 Handover (0.7.0).** `lib/handover.ts`, tracker card. Unit: toggling. E2E: shown on Sold only, persists, owner only.

## Non-functional

- [x] NFR-01 under 60 s: Express (216 files) under 1 s; Django (7,100) about 3 s; VS Code (21,900) 6 to 11 s, sampled.
- [x] NFR-02 secrets never stored, logged or sent to the model (redacted README excerpt, findings hold no values).
- [x] NFR-03 AI output cites evidence or is dropped.
- [x] NFR-04 SSRF: strict URL parsing; requests go only to api.github.com and registries.
- [x] NFR-05 delimited untrusted data, strict JSON output schema.
- [x] NFR-06 Postgres-backed rate limits on scans, inquiries, messages, reports and regenerations.
- [x] NFR-07 model output capped at 2,000 tokens; input capped (120 facts, 25 findings, 3,000-character README).
- [x] NFR-08 delete-my-data on `/account`.

## Not done

- [ ] Real payments (Stripe or Paystack) and escrow: roadmap.
- [ ] Live test of GitHub and Google sign-in (waiting on OAuth apps).
- [ ] Live test of each AI provider (waiting on API keys).
