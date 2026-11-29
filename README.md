# Graveyard Broker

Scan an abandoned GitHub repo, get a revive/sell/archive verdict, a fix list, a listing page and a buyer inquiry tracker.

Built for Kiroween 2026 (Resurrection category).

## Status

Project skeleton only. The scan, verdict, listing and tracker features are not built yet. Requirements are in [`.kiro/specs/graveyard-broker/requirements.md`](.kiro/specs/graveyard-broker/requirements.md).

## Local setup

Requires Node.js 22 and Docker.

```bash
npm install
cp .env.example .env.local      # then fill in GITHUB_TOKEN
docker compose up -d db
npm run db:generate
npm run db:migrate
npm run dev
```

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

## Kiro

Steering files are in `.kiro/steering/` and specs in `.kiro/specs/`. The `.kiro` folder is committed on purpose.
