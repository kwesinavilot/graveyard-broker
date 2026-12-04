# Changelog

All notable changes to Graveyard Broker. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and versions follow [Semantic Versioning](https://semver.org/). Each release lists the database migrations and environment variables it needs.

## [Unreleased]

## [0.14.0] - 2026-12-05

### Added
- Earnings page at `/earnings` (header and footer links). It shows the total agreed in accepted offers, the total on projects marked Sold, and a list of accepted offers with buyer, date and status.
- Payout methods: Stripe, PayPal and Paystack, each with a "Coming soon" badge and a disabled Connect button. "Paid out through Graveyard Broker" shows $0 until payouts launch.

### Notes
- No migration. No new environment variables. No payment provider is connected.

## [0.13.0] - 2026-12-05

### Added
- Running pumpkins on the landing page: five cartoon jack-o'-lanterns with glowing faces roll and bounce along the bottom of the hero, each at its own size, speed, hop height and direction, squashing as they land, with shadows that shrink as they jump. Three show on phones, five on larger screens. Pure CSS, decorative only (hidden from screen readers, not clickable, kept below the text). With reduced motion they rest in a row.

### Notes
- No migration. No new environment variables.

## [0.12.0] - 2026-12-05

### Changed
- "Continue with GitHub" and "Continue with Google" buttons show each provider's logo.

### Fixed
- "Invalid origin" when signing in with email. The app now also trusts the `www.` / non-`www.` twin of `BETTER_AUTH_URL`, its own Vercel production, branch and deployment URLs, and in development both `localhost` and `127.0.0.1`. Other origins are still rejected. Extra origins can be added with `BETTER_AUTH_TRUSTED_ORIGINS` (comma-separated).

### Notes
- No migration. Optional environment variable: `BETTER_AUTH_TRUSTED_ORIGINS`.

## [0.11.0] - 2026-12-05

### Changed
- Visual refresh. New palette: a cool near-black background with faint orange and indigo glows, crisp grey-white text instead of the warm parchment tones, and a brighter pumpkin-orange accent. Tighter, lighter heading type, and translucent cards with hairline borders.
- Emoji icons replaced with one consistent line-icon set (lucide-react): verdict and severity badges, landing-page checks, onboarding choices, locks, alerts, the logo and the tombstone cards.
- Landing hero: the text column is wider and the sample report card smaller, so the headline and scan box no longer feel squeezed.

### Added
- Faint, slowly drifting line-art pumpkins in the page background (about 6% opacity) and a pumpkin in the closing call to action. They're hidden from screen readers, can't be clicked, and stop moving with reduced motion.

### Notes
- No migration. No new environment variables. New dependency: `lucide-react`.

## [0.10.0] - 2026-12-05

### Changed
- Buyers no longer see a project's verdict (revive, sell or archive). The verdict is advice to the owner, and on a listing it reads as a judgement of the project ("Archive") rather than condition information. Buyers still see the readiness score, blockers and the condition report. Removed from marketplace cards, the verdict filter, listing pages and their teaser, page metadata, the landing page's "Top picks" and saved searches. Verdict data is no longer sent to buyers' browsers at all.
- AI listing drafts must not mention the verdict in buyer-facing text; sentences that do are dropped. The owner-only verdict explanation is unchanged.
- Confirmation messages ("Access granted…", "Offer sent.", "Published…") fade out after 6 seconds, pausing while hovered or focused, and have a close button. Error messages stay until dismissed. Both are removed from the address bar, so refreshing or sharing the page doesn't show them again.

### Notes
- No migration. No new environment variables.
- Saved searches that included a verdict keep working; the verdict part is ignored.

## [0.9.0] - 2026-12-05

### Changed
- New landing page, built to get visitors to their first scan:
  - Hero with a clear promise, the scan box above the fold, and the real sample report beside it as proof (verdict, score, value range and the top three fixes with file and line).
  - "I'm selling / I'm buying" switch in the hero (pattern from Acquire.com): sellers get the scan box, buyers get a marketplace search.
  - Live platform numbers (repos scanned, leaked secrets caught, projects listed), from real data only. Each appears once it passes a threshold, so a new site shows none.
  - Sections for the problem, what the scan checks, how it works, sellers and buyers, recently listed projects (teaser fields only), pricing, an FAQ and a closing call to action.
- Better page title, description and Open Graph tags for sharing.
- More from Acquire.com's homepage: an example offer card layered over the sample report in the hero; recent listings as a swipeable "Top picks" row with category header bands and a "See all" button; a multi-column footer (Sellers, Buyers, Legal, Project).

### Notes
- No migration. No new environment variables.

## [0.8.0] - 2026-12-05

### Added
- Vercel Web Analytics (`@vercel/analytics`): cookieless page-view counts, shown in the Vercel dashboard under Analytics.

### Security
- Query strings and URL fragments are stripped before page views are sent, so password-reset tokens, unsubscribe tokens and search text never reach analytics.

### Changed
- Privacy Policy version 2 (effective 5 Dec 2026) describes the analytics. Version 1 stays available at `/legal/privacy-policy`.

### Notes
- No migration. No new environment variables.
- Turn on Web Analytics for the project in the Vercel dashboard (Project → Analytics → Enable), then redeploy. Data appears only on deployed sites, not in local development.

## [0.7.0] - 2026-12-04

Ideas adopted from DataVendor (GitHub connector) and Acquire.com (saved searches, closing checklist).

### Added
- Import from GitHub at `/import`: list a user's public repos (yours automatically if you signed in with GitHub, or any username), filter them, hide forks, pick up to 10 and scan them one after another with live progress per repo. Repos already scanned show their verdict. Scans stop early if you run out of credits. Only public data is read; no extra GitHub permissions are requested.
- Saved searches: on the marketplace, members can save the current search ("Email me when new projects match") and get one email when a matching project is first published. Up to 10 per person; manage them on the account page. Sellers aren't alerted about their own listings, and re-publishing doesn't alert again.
- Handover checklist on tracker cards marked Sold: eight steps from agreeing terms in writing to unpublishing, with progress ("3 of 8 done").

### Notes
- Migration `0004`: `saved_searches` table; `listings.alerts_sent_at`, `listings.handover`.
- No new environment variables. Saved-search emails need Resend (0.3.0) and respect each user's notification setting.

## [0.6.0] - 2026-12-04

Ideas adopted from DataVendor (versioned agreements) and Acquire.com (NDA-gated access).

### Added
- Versioned agreements: Terms of Use, Seller Agreement, Buyer Agreement, Mutual Nondisclosure Agreement and a Privacy Policy, at `/legal/<document>`. Each version is identified by a hash of its text and an effective date, and every version can be downloaded as Markdown.
- Each acceptance is recorded with the document, version, date and a hashed IP. **Account → Agreements** lists them ("Accepted 4 Dec 2026 by … · version …") with downloads, and flags documents with a newer version.
- You're asked for the Terms of Use during onboarding. Publishing needs the Seller Agreement and Mutual NDA. Requesting access needs the Buyer Agreement and Mutual NDA. Documents already accepted in their current version aren't asked for again.
- NDA-gated access requests: buyers request access to a listing's full condition report and messaging by accepting the Buyer Agreement and Mutual NDA, with an optional note. Requests are approved automatically by default; sellers can switch that off per listing on the tracker card and approve or decline each request. Both sides get an email.
- Terms and Privacy links in the footer.

### Changed
- Signed-in members who haven't been given access see the summary, price, repo and seller, but not the full condition report or the contact form. Buyers who already had a conversation before 0.6.0 keep access.
- Sending an inquiry now checks for approved access on the server.

### Security
- The agreement texts are drafts that have not been reviewed by a lawyer. Each document says so.

### Notes
- Migration `0003`: `agreement_acceptances` and `access_requests` tables; `listings.auto_approve`.
- No new environment variables.
- To change an agreement, add a new version to `src/lib/agreements/texts.ts`. Don't edit old versions, because acceptances point at them.

## [0.5.0] - 2026-12-04

Ideas adopted from DataVendor (onboarding, categories) and Acquire.com (offers).

### Added
- Onboarding after sign-up: "What do you want to do?" (sell, buy or both), then "Which kinds of projects?" with search and a live "N selected" count. Sellers land on the scan page; buyers land on the marketplace, filtered when they chose one category. Change it later from the account page.
- Project categories: SaaS and web apps, Mobile apps, Games, APIs and backends, AI and agent tools, Browser extensions, Libraries and CLIs, Desktop apps, Monorepos, Something else. The scanner suggests one for each listing, the seller can change it in the editor, and the marketplace filters by it.
- Structured offers in conversations: amount, optional terms and an expiry (3, 7, 14 or 30 days). Either side can make one, the other side accepts or declines, and the sender can withdraw. A new offer replaces your open one. Accepting moves the tracker card to Negotiating. Offer events appear in the chat, trigger the usual email, and show on the inbox and tracker card.
- Version number and changelog link in the footer.

### Notes
- Migration `0002`: `offers` table; `users.intent`, `users.interests`, `users.onboarded_at`; `listings.category`; `messages.kind`.
- No new environment variables.
- Listings created before 0.5.0 have the category "Something else" until the seller picks one.

## [0.4.0] - 2026-12-04

Pull request #4.

### Added
- Public marketplace at `/marketplace`: published listings as tombstone cards with search, a verdict filter, sorting and pages.
- Signed-out visitors see a teaser (title, stack, verdict, readiness score, last commit, blocker count). The price, repo, seller and summary are only sent to signed-in members. Listing pages are gated the same way.
- Skeleton loading states with an animated reveal on every page.
- Pending state with a spinner and double-submit protection on every form button.
- Active and pending hints on header and card links; hover and press feedback.

### Changed
- The personal dashboard link is now "My repos".
- `npm run admin:promote` reads `DATABASE_URL` from `.env.local`.

### Notes
- No migration. No new environment variables.

## [0.3.0] - 2026-12-01

Pull request #3.

### Added
- Email through Resend: password reset, optional email verification, notifications for new inquiries, new messages (at most one per conversation every 15 minutes) and new reports (admins).
- Notification setting on the account page, an unsubscribe page and one-click unsubscribe for mail clients.
- `pyproject.toml` dependency parsing (PEP 621 and Poetry).

### Changed
- Large repos: the scanner lists every file, then reads the most useful files first, up to 10,000 files or 48 MB of text, within 35 seconds. Small repos download as one tarball; large ones are read 48 files at a time.
- Scan progress shows live file counts.

### Notes
- Migration `0001` adds 3 columns.
- New environment variables: `RESEND_API_KEY`, `EMAIL_FROM`.

## [0.2.0] - 2026-12-01

Pull request #2.

### Added
- Scanner: secrets, license, dependencies (npm, PyPI, Go, crates.io, Packagist, RubyGems, with OSV vulnerability lookups), README, tests, CI and activity.
- Rule-based verdict, readiness score, confidence, value range and fix list.
- AI listing drafts from scan facts only, with a template fallback; listing editor, ownership notice, publish and unpublish, public listing page.
- Buyer inquiries and in-app messaging; kanban tracker with private notes.
- One free anonymous scan, then $10 scans through a test-mode checkout; scan cache for unchanged commits.
- Admin area: encrypted API keys for seven AI providers, model test, report review and takedowns.
- Personal graveyard dashboard, sample report, report form, delete-my-data, reduced-motion setting.

### Notes
- Migration `0000` was regenerated in this release. Reset any database migrated with 0.1.0.
- New environment variables: `SETTINGS_ENCRYPTION_KEY`, `CHECKOUT_MODE`, `GITHUB_TOKEN`.

## [0.1.0] - 2026-11-30

Pull request #1.

### Added
- Next.js 16, TypeScript, Tailwind and Postgres (Drizzle) project.
- Accounts with Better Auth: email and password, GitHub and Google sign-in.
- Kiro steering files and the requirements spec.

[Unreleased]: https://github.com/kwesinavilot/graveyard-broker/compare/v0.14.0...HEAD
[0.14.0]: https://github.com/kwesinavilot/graveyard-broker/compare/v0.13.0...v0.14.0
[0.13.0]: https://github.com/kwesinavilot/graveyard-broker/compare/v0.12.0...v0.13.0
[0.12.0]: https://github.com/kwesinavilot/graveyard-broker/compare/v0.11.0...v0.12.0
[0.11.0]: https://github.com/kwesinavilot/graveyard-broker/compare/v0.10.0...v0.11.0
[0.10.0]: https://github.com/kwesinavilot/graveyard-broker/compare/v0.9.0...v0.10.0
[0.9.0]: https://github.com/kwesinavilot/graveyard-broker/compare/v0.8.0...v0.9.0
[0.8.0]: https://github.com/kwesinavilot/graveyard-broker/compare/v0.7.0...v0.8.0
[0.7.0]: https://github.com/kwesinavilot/graveyard-broker/compare/v0.6.0...v0.7.0
[0.6.0]: https://github.com/kwesinavilot/graveyard-broker/compare/v0.5.0...v0.6.0
[0.5.0]: https://github.com/kwesinavilot/graveyard-broker/compare/v0.4.0...v0.5.0
[0.4.0]: https://github.com/kwesinavilot/graveyard-broker/compare/v0.3.0...v0.4.0
[0.3.0]: https://github.com/kwesinavilot/graveyard-broker/compare/v0.2.0...v0.3.0
[0.2.0]: https://github.com/kwesinavilot/graveyard-broker/compare/v0.1.0...v0.2.0
[0.1.0]: https://github.com/kwesinavilot/graveyard-broker/releases/tag/v0.1.0
