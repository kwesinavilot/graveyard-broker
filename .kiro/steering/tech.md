---
inclusion: always
---

# Tech

## Stack

- Next.js 16 (App Router), React 19, TypeScript (strict), Tailwind CSS 4.
- Postgres through Drizzle ORM and the `postgres` driver. Local database via `docker-compose.yml`.
- Zod for validating input at every trust boundary (URLs, forms, model output).
- Vitest for unit tests (`npm test`, which runs `vitest --run`).
- GitHub REST API with a server-side, read-only token. OSV for vulnerability lookups.
- One LLM API for listing text, behind a single interface in `src/lib/llm/`. Provider not chosen yet.

Next.js 16 differs from older versions. Read the relevant guide in `node_modules/next/dist/docs/` before writing Next.js code (see `AGENTS.md`). `cacheComponents` is enabled.

## Folder layout

```
src/
  app/              routes, pages, route handlers (/api/scan, /api/inquiries)
  db/               schema.ts (Drizzle tables), index.ts (server-only client)
  lib/
    scanner/        deterministic scan passes: fetch, classify, secrets, license, deps, hygiene, assemble
    verdict/        pure verdict, score and value-range engine (no network)
    llm/            model interface, prompt, output validation, template fallback
    github/         GitHub API client and URL validation
.kiro/
  steering/         these files
  specs/            requirements, design, tasks
```

## Rules

- The scanner decides what is a secret, vulnerability or license. The model never does. The verdict and price range come from rules, not the model.
- The scanner and verdict engine are pure functions of their input, tested with fixtures. No network inside `lib/verdict/`.
- Secret values are redacted at detection time. Never store, log or send them to the model. Findings hold path, line and rule only.
- Repo text (README, files) is untrusted. Send it to the model only inside a delimited data block, and validate model output as strict JSON.
- Validate repo URLs against a strict `https://github.com/{owner}/{repo}` pattern before any request (SSRF protection).
- Tokens and API keys live in environment variables (`.env.local`, see `.env.example`) and are read only in server code. Import `server-only` in modules that touch them.
- Sanitize all rendered user and model text. Never use `dangerouslySetInnerHTML` for it.
- Scan of a repo under 500 files must finish in under 60 seconds.

## Commands

- `npm run dev` / `npm run build` / `npm run lint` / `npm run typecheck` / `npm test`
- `docker compose up -d db`, then `npm run db:generate` and `npm run db:migrate`
