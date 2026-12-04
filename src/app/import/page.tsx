import { and, desc, eq } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { ListSkeleton, Reveal } from "@/components/skeleton";
import { db } from "@/db";
import { accounts, repos, scans } from "@/db/schema";
import { requireUser } from "@/lib/auth/session";
import { GitHubError, isGithubLogin, listUserRepos, loginForGithubId } from "@/lib/github/client";
import { RepoPicker } from "./repo-picker";

export const metadata: Metadata = { title: "Import from GitHub · Graveyard Broker", robots: { index: false } };

export default function ImportPage({ searchParams }: PageProps<"/import">) {
  return (
    <main className="mx-auto w-full max-w-4xl flex-1 px-6 py-10">
      <h1 className="font-display text-3xl font-semibold">Import from GitHub</h1>
      <p className="mt-1 max-w-2xl text-sm text-bone-muted">
        Pick public repos to scan in one go. We read public data only and never ask for access to your private repos.
      </p>
      <Reveal label="Loading your repos" fallback={<div className="mt-6"><ListSkeleton rows={6} /></div>}>
        <Picker searchParams={searchParams} />
      </Reveal>
    </main>
  );
}

async function Picker({ searchParams }: Pick<PageProps<"/import">, "searchParams">) {
  const user = await requireUser("/import");
  const sp = await searchParams;
  const [gh] = await db.select({ accountId: accounts.accountId }).from(accounts).where(and(eq(accounts.userId, user.id), eq(accounts.providerId, "github")));
  const linkedLogin = gh ? await loginForGithubId(gh.accountId) : null;
  const requested = typeof sp.user === "string" ? sp.user.trim() : "";
  const login = isGithubLogin(requested) ? requested : linkedLogin;

  const lookup = (
    <form action="/import" className="mt-6 flex flex-wrap items-end gap-3">
      <div className="flex flex-col gap-1">
        <label htmlFor="gh-user" className="text-sm">
          GitHub username
        </label>
        <input id="gh-user" name="user" defaultValue={login ?? ""} placeholder="e.g. octocat" className="rounded-md border border-bone-muted/40 bg-slate-raised px-3 py-2 font-mono text-sm" />
      </div>
      <button type="submit" className="btn rounded-md border border-bone-muted/30 px-4 py-2 text-sm">
        Show repos
      </button>
      {linkedLogin ? (
        <p className="text-xs text-bone-muted">Signed in with GitHub as {linkedLogin}.</p>
      ) : (
        <p className="text-xs text-bone-muted">Sign in with GitHub to load your repos automatically and get a verified-owner badge on listings.</p>
      )}
    </form>
  );

  if (!login) {
    return (
      <>
        {lookup}
        {requested && (
          <p role="alert" className="mt-3 text-sm text-amber">
            That isn&apos;t a valid GitHub username.
          </p>
        )}
      </>
    );
  }

  let list;
  try {
    list = await listUserRepos(login);
  } catch (e) {
    const msg = e instanceof GitHubError ? (e.code === "rate_limited" ? "GitHub's rate limit was reached. Try again in a few minutes." : e.code === "not_found" ? `No GitHub user called ${login}.` : e.message) : "GitHub could not be reached.";
    return (
      <>
        {lookup}
        <p role="alert" className="mt-3 text-sm text-amber">
          {msg}
        </p>
      </>
    );
  }

  // Latest scan this user has for each repo.
  const mine = await db
    .select({ id: scans.id, fullName: repos.fullName, verdict: scans.verdict, score: scans.score })
    .from(scans)
    .innerJoin(repos, eq(repos.id, scans.repoId))
    .where(eq(scans.userId, user.id))
    .orderBy(desc(scans.createdAt));
  const latest = new Map<string, { id: string; verdict: string; score: number }>();
  for (const s of mine) if (!latest.has(s.fullName)) latest.set(s.fullName, { id: s.id, verdict: s.verdict, score: s.score });

  return (
    <>
      {lookup}
      <div className="mt-6">
        {list.length === 0 ? (
          <p className="text-sm text-bone-muted">{login} has no public repos.</p>
        ) : (
          <RepoPicker credits={user.credits} repos={list.map((r) => ({ ...r, scan: latest.get(r.fullName.toLowerCase()) ?? null }))} />
        )}
      </div>
      <p className="mt-6 text-xs text-bone-muted">
        Done scanning?{" "}
        <Link href="/graveyard" className="text-amber underline">
          See all your repos
        </Link>
        .
      </p>
    </>
  );
}
