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
- Better Auth for accounts: email and password, GitHub and Google sign-in (identity only, no repo scopes), password reset. Config in `src/lib/auth/`. Email verification is optional (`AUTH_REQUIRE_EMAIL_VERIFICATION`).
- Email through Resend's HTTP API (`src/lib/email.ts`, no SDK). Templates in `src/lib/email-templates.ts`; notification rules in `src/lib/notifications.ts`.
- Vercel AI SDK for listing text, behind a single interface in `src/lib/llm/`. The admin picks the provider and model (OpenAI, Anthropic, Google, DeepSeek, Mistral, xAI, Groq) in the admin area.

Next.js 16 differs from older versions. Read the relevant guide in `node_modules/next/dist/docs/` before writing Next.js code (see `AGENTS.md`). `cacheComponents` is enabled.

## Folder layout

```
src/
  app/              pages, server actions (actions.ts next to each page) and route handlers
    api/scan/       POST, streams NDJSON scan progress
    api/threads/    GET (poll) and POST messages
  components/       shared UI (report view, verdict badges, header)
  db/               schema.ts (Drizzle tables, incl. Better Auth tables), index.ts (lazy server-only client)
  lib/
    auth/           Better Auth server config, client, session helpers (getCurrentUser, requireUser, requireAdmin)
    github/         URL validation, API client, tarball reader
    scanner/        pure scan passes: files, stack, secrets, license, deps, hygiene, assemble; deps-intel.ts is the only network part
    verdict/        pure score, verdict, confidence, value range and fix order (no network)
    llm/            provider registry, admin settings (encrypted keys), prompt and output validation, template fallback
    scan-service.ts orchestrates a scan: entitlement, cache, pipeline, persistence, credits
    listings.ts     listings and the kanban tracker
    messaging.ts    inquiry threads and messages
    sample.ts       fixture repo for /sample and the tests
.kiro/
  steering/         these files
  specs/            requirements and tasks
```

Data access lives in `src/lib/*`; every function there takes the acting user's id and checks ownership itself.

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
- Scans must finish inside the 60-second route limit. The file list comes from one tree API call; files are read by priority within `MAX_FILES_READ` / `MAX_TEXT_BYTES` (`scanner/files.ts`) and stop at `READ_BUDGET_MS` (`scan-service.ts`). Small repos use one tarball, large ones parallel raw reads. Change these limits only with a benchmark.
- Send email after the response with `deliverLater` (`next/server` `after`). Email failures must never fail the user's action. Escape every user value in templates, and never log email bodies in production (they hold sign-in links).
- Notification emails respect `users.email_notifications` and carry an unsubscribe link and `List-Unsubscribe` headers. Account emails (reset, verification) do not.
- With `cacheComponents`, `notFound()` inside a `<Suspense>` boundary streams the not-found UI with HTTP 200. Protect data by not rendering it, never by relying on the status code.
- Server action files (`"use server"`) may export only async functions.
- Tests: unit tests sit next to the code (`*.test.ts`). Pure modules are tested with the fixture in `src/lib/sample.ts`; model calls use `MockLanguageModelV4` from `ai/test`.

## Versioning

- Every user-facing change gets an entry in `CHANGELOG.md` (Keep a Changelog sections: Added, Changed, Fixed, Security, Notes). Notes list migrations and new environment variables.
- Bump `package.json` `version` with semver (new features: minor; fixes: patch). Tag the merge commit on `main` as `vX.Y.Z`.
- Agreement texts are versioned by content hash: add a new version in `src/lib/agreements/texts.ts`, never edit an old one.

## Commands

- `npm run dev` / `npm run build` / `npm run lint` / `npm run typecheck` / `npm test`
- `docker compose up -d db`, then `npm run db:generate` and `npm run db:migrate`
- `npm run admin:promote -- you@example.com` to make an existing account an admin
