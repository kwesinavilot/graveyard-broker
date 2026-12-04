# Changelog

All notable changes to Graveyard Broker. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and versions follow [Semantic Versioning](https://semver.org/). Each release lists the database migrations and environment variables it needs.

## [Unreleased]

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

[Unreleased]: https://github.com/kwesinavilot/graveyard-broker/compare/v0.5.0...HEAD
[0.5.0]: https://github.com/kwesinavilot/graveyard-broker/compare/v0.4.0...v0.5.0
[0.4.0]: https://github.com/kwesinavilot/graveyard-broker/compare/v0.3.0...v0.4.0
[0.3.0]: https://github.com/kwesinavilot/graveyard-broker/compare/v0.2.0...v0.3.0
[0.2.0]: https://github.com/kwesinavilot/graveyard-broker/compare/v0.1.0...v0.2.0
[0.1.0]: https://github.com/kwesinavilot/graveyard-broker/releases/tag/v0.1.0
