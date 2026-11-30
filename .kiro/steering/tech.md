---
inclusion: always
---

# Tech

## Stack

- Next.js 16 (App Router), React 19, TypeScript (strict), Tailwind CSS 4.
- Hosting: Vercel (app) and Neon (Postgres). Use Neon's pooled connection string in `DATABASE_URL`; the driver runs with `prepare: false` for the pooler.
- Postgres through Drizzle ORM and the `postgres` driver. Local database via `docker-compose.yml`.
- Zod for validating input at every trust boundary (URLs, forms, model output).
- Vitest for unit tests (`npm test`, which runs `vitest --run`).
- GitHub REST API with a server-side, read-only token. OSV for vulnerability lookups.
- Better Auth for accounts: email and password, GitHub and Google sign-in (identity only, no repo scopes). Config in `src/lib/auth/`. Email verification is built but off (`AUTH_REQUIRE_EMAIL_VERIFICATION`).
- Vercel AI SDK for listing text, behind a single interface in `src/lib/llm/`. The admin picks the provider and model (OpenAI, Anthropic, Google, DeepSeek, Mistral, xAI, Groq) in the admin area.

Next.js 16 differs from older versions. Read the relevant guide in `node_modules/next/dist/docs/` before writing Next.js code (see `AGENTS.md`). `cacheComponents` is enabled.

## Folder layout

```
src/
  app/              routes, pages, route handlers (/api/scan, /api/inquiries)
  db/               schema.ts (Drizzle tables, incl. Better Auth tables), index.ts (lazy server-only client)
  lib/
    auth/           Better Auth server config, client, session helpers (getCurrentUser, requireUser, requireAdmin)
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
- Check the session in every page, server action and route handler that touches user data (`requireUser`, `requireAdmin` in `src/lib/auth/session.ts`). Never trust the client for authorization. Session reads in pages sit behind `<Suspense>` because `cacheComponents` is on.
- Role and credits are server-only fields. Admin rights are granted only with `npm run admin:promote`.
- Sanitize all rendered user and model text. Never use `dangerouslySetInnerHTML` for it.
- Scan of a repo under 500 files must finish in under 60 seconds.

## Commands

- `npm run dev` / `npm run build` / `npm run lint` / `npm run typecheck` / `npm test`
- `docker compose up -d db`, then `npm run db:generate` and `npm run db:migrate`
- `npm run admin:promote -- you@example.com` to make an existing account an admin
