# Graveyard Broker

Scan an abandoned GitHub repo, get a revive/sell/archive verdict, a fix list, a listing page and a buyer inquiry tracker.

Built for Kiroween 2026 (Resurrection category).

## What it does

1. **Scan.** Paste a public repo URL. The scanner downloads the repo once (one tarball) and checks committed secrets, the license, dependency manifests (npm, PyPI, Go, crates.io, Packagist, RubyGems) against registries and the [OSV](https://osv.dev) vulnerability database, the README, tests, CI and activity. Every finding links to the file and line on GitHub. Secret values are never stored.
2. **Decide.** A rule-based engine gives a readiness score (0 to 100, capped at 59 while any Blocker remains), a verdict (Revive, Sell, Archive), a confidence level, a value range with the factors that moved it, and a fix list ordered by impact. Every report says what was and was not checked.
3. **List.** Signed-in owners get an AI-written listing draft (or a template if no model is configured) that may only use facts from the scan. They edit it, confirm the ownership notice and publish a public listing page.
4. **Sell.** Signed-in buyers send an inquiry, which opens an in-app message thread. The owner tracks each listing on a five-column kanban board (Drafted, Listed, Inquiry, Negotiating, Sold) with private notes.
5. **Marketplace.** `/marketplace` lists every published project as a tombstone card with search, verdict filter and sorting. Signed-out visitors see the title, stack, verdict, readiness score and blocker count; the price, repo, seller, summary and full listing page are for signed-in members.
6. **Deals.** Onboarding asks whether you want to sell or buy and which project categories interest you. Buyers request access to a listing's full report by accepting a Mutual NDA and the Buyer Agreement, then message the seller and make structured offers. Sellers approve requests (or let them through automatically), accept or decline offers, and follow a handover checklist once a project is sold. Every agreement is versioned, and each acceptance is listed under Account → Agreements.
7. **Import and alerts.** Scan many public repos at once from `/import`. Buyers save marketplace searches and get an email when a matching project is listed.
8. **Email.** Password reset, optional email verification, and notifications for new inquiries, messages (at most one per conversation every 15 minutes) and, for admins, new reports. Every notification has a one-click unsubscribe.

### Large repos

The scanner lists every file with one GitHub tree call, then reads the most useful files first (licenses, READMEs, manifests anywhere in the repo, env and config files, CI, then code from the top level down) up to 10,000 files or 48 MB of text. Repos under 120 MB are downloaded as one tarball; bigger ones are read file by file, 48 at a time. Reading stops after 35 seconds, and the report says when a repo was sampled. Measured in the build sandbox: Django (7,100 files) read in full in about 3 s; VS Code (21,900 files) read 6,200 files in 6 to 11 s.

Pricing: one free scan per visitor without an account, then $10 per scan (test-mode checkout). Re-scanning an unchanged commit is free.

## Email setup

1. Create a [Resend](https://resend.com) account, verify your sending domain, and create an API key.
2. Set `RESEND_API_KEY` and `EMAIL_FROM` (an address on the verified domain).
3. Optional: set `AUTH_REQUIRE_EMAIL_VERIFICATION=true` so new accounts must confirm their address.

Users turn notifications on or off on `/account`. Account emails (password reset, verification) are always sent.

## Stack

Next.js 16 (App Router, Cache Components), React 19, TypeScript, Tailwind CSS 4, Postgres with Drizzle ORM, Better Auth (email and password, GitHub, Google), Vercel AI SDK (OpenAI, Anthropic, Google, DeepSeek, Mistral, xAI, Groq), Vitest. Hosting: Vercel and Neon.

## Local setup

Requires Node.js 22 and Docker.

```bash
npm install
cp .env.example .env.local      # fill in BETTER_AUTH_SECRET, SETTINGS_ENCRYPTION_KEY, GITHUB_TOKEN
docker compose up -d db
npm run db:migrate
npm run dev
```

Sign up at `/sign-up`, then make yourself an admin and set up a model at `/admin`:

```bash
npm run admin:promote -- you@example.com       # uses DATABASE_URL from .env.local
```

For the deployed site, either run it against Neon (`DATABASE_URL="<Neon URL>" npm run admin:promote -- you@example.com`) or run this in the Neon SQL Editor:

```sql
update users set role = 'admin' where lower(email) = lower('you@example.com');
```

Sign out and back in (or refresh) to see the Admin link.

Until a model is configured, listing drafts use a template built from scan facts.

GitHub and Google sign-in appear only when their client id and secret are set. Callback URLs:

- GitHub: `{BETTER_AUTH_URL}/api/auth/callback/github`
- Google: `{BETTER_AUTH_URL}/api/auth/callback/google`

## Deploying (Vercel + Neon)

1. Create a Neon project and copy its **pooled** connection string.
2. Import the repo into Vercel and set every variable from `.env.example`. `BETTER_AUTH_URL` is the production URL.
3. Run `DATABASE_URL=<neon url> npm run db:migrate` once from your machine (and after each schema change).
4. Promote your account with `npm run admin:promote` against the Neon URL.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the dev server |
| `npm run build` | Production build |
| `npm run lint` | ESLint |
| `npm run typecheck` | Route types and TypeScript check |
| `npm test` | Unit tests (Vitest, single run) |
| `npm run db:generate` | Generate SQL migrations from `src/db/schema.ts` |
| `npm run db:migrate` | Apply migrations |
| `npm run admin:promote -- <email>` | Make an existing account an admin |

## Known limits

- Pattern matching produces false positives and misses. Git history is not scanned.
- Nothing in the repo is executed, so "tests present" does not mean "tests pass".
- Messages refresh by polling every 12 seconds. Email notifications need Resend configured.
- Very large repos are sampled: a scan reads up to 10,000 files or 48 MB of text in 35 seconds.
- Checkout is test mode only. No payment provider is integrated.
- The ownership check is basic: a "verified" badge appears when the seller signed in with the GitHub account that owns the repo.

## Versions

See [CHANGELOG.md](CHANGELOG.md). Releases are tagged `vX.Y.Z` on `main`. Each release lists the migrations and environment variables it needs, so run `npm run db:migrate` after pulling.

## Kiro

Steering files are in `.kiro/steering/` and the spec (requirements and tasks) in `.kiro/specs/graveyard-broker/`. The `.kiro` folder is committed on purpose.
