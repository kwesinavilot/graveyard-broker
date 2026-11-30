# Graveyard Broker

Scan an abandoned GitHub repo, get a revive/sell/archive verdict, a fix list, a listing page and a buyer inquiry tracker.

Built for Kiroween 2026 (Resurrection category).

## Status

Project skeleton plus accounts (sign up and sign in). The scan, verdict, listing, messaging and tracker features are not built yet. Requirements are in [`.kiro/specs/graveyard-broker/requirements.md`](.kiro/specs/graveyard-broker/requirements.md).

## Local setup

Requires Node.js 22 and Docker.

```bash
npm install
cp .env.example .env.local      # then fill in BETTER_AUTH_SECRET and GITHUB_TOKEN
docker compose up -d db
npm run db:migrate
npm run dev
```

Sign up at `/sign-up`, then make yourself an admin:

```bash
npm run admin:promote -- you@example.com
```

GitHub and Google sign-in appear only when their client id and secret are set in `.env.local`. The OAuth callback URLs are:

- GitHub: `{BETTER_AUTH_URL}/api/auth/callback/github`
- Google: `{BETTER_AUTH_URL}/api/auth/callback/google`

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the dev server |
| `npm run build` | Production build |
| `npm run lint` | ESLint |
| `npm run typecheck` | TypeScript check |
| `npm test` | Unit tests (Vitest, single run) |
| `npm run db:generate` | Generate SQL migrations from `src/db/schema.ts` |
| `npm run db:migrate` | Apply migrations |
| `npm run admin:promote -- <email>` | Make an existing account an admin |

## Kiro

Steering files are in `.kiro/steering/` and specs in `.kiro/specs/`. The `.kiro` folder is committed on purpose.
