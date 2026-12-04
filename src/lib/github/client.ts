import "server-only";
import { looksBinary, planReads } from "@/lib/scanner/files";
import type { RepoMeta, RepoSnapshot, TreeEntry } from "@/lib/scanner/types";
import { TarReader } from "./tar";
import type { RepoRef } from "./url";

// FR-02 / FR-03. All GitHub reads go through here, with a server-side
// read-only token. Requests only ever target api.github.com and the
// codeload redirect GitHub returns for tarballs, plus raw.githubusercontent.com
// for reading single files of large repos.

const API = "https://api.github.com";
const TIMEOUT_MS = 20_000;

export type GitHubErrorCode = "not_found" | "private" | "rate_limited" | "empty" | "upstream";

export class GitHubError extends Error {
  constructor(
    public code: GitHubErrorCode,
    message: string,
    public retryAt: Date | null = null,
  ) {
    super(message);
  }
}

function headers(): HeadersInit {
  const h: Record<string, string> = {
    Accept: "application/vnd.github+json",
    "User-Agent": "graveyard-broker",
    "X-GitHub-Api-Version": "2022-11-28",
  };
  if (process.env.GITHUB_TOKEN) h.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  return h;
}

async function gh(path: string): Promise<Response> {
  let res: Response;
  try {
    res = await fetch(`${API}${path}`, {
      headers: headers(),
      signal: AbortSignal.timeout(TIMEOUT_MS),
      cache: "no-store",
    });
  } catch {
    throw new GitHubError("upstream", "GitHub did not respond. Try again in a moment.");
  }
  if (res.ok) return res;

  const remaining = res.headers.get("x-ratelimit-remaining");
  if (res.status === 429 || (res.status === 403 && remaining === "0")) {
    const reset = Number(res.headers.get("x-ratelimit-reset"));
    const retryAfter = Number(res.headers.get("retry-after"));
    const retryAt = reset
      ? new Date(reset * 1000)
      : retryAfter
        ? new Date(Date.now() + retryAfter * 1000)
        : new Date(Date.now() + 60_000);
    throw new GitHubError("rate_limited", "GitHub's rate limit was reached.", retryAt);
  }
  if (res.status === 404 || res.status === 451) {
    throw new GitHubError("not_found", "Repo not found. It may be private, renamed or deleted.");
  }
  if (res.status === 409) throw new GitHubError("empty", "This repo is empty.");
  throw new GitHubError("upstream", `GitHub returned an error (${res.status}).`);
}

export interface RepoHead {
  meta: Omit<RepoMeta, "languages">;
}

/** Two calls: repo metadata, and the latest 100 commits (head sha + recent activity). */
export async function fetchRepoHead(ref: RepoRef): Promise<RepoHead> {
  const repo = (await (await gh(`/repos/${ref.owner}/${ref.name}`)).json()) as Record<string, unknown>;
  if (repo.private) throw new GitHubError("private", "This repo is private. Only public repos can be scanned.");
  const branch = String(repo.default_branch ?? "main");
  const commits = (await (
    await gh(`/repos/${ref.owner}/${ref.name}/commits?sha=${encodeURIComponent(branch)}&per_page=100`)
  ).json()) as { sha?: string; commit?: { committer?: { date?: string } } }[];
  const head = Array.isArray(commits) ? commits[0] : undefined;
  if (!head?.sha) throw new GitHubError("empty", "This repo has no commits.");
  const since = Date.now() - 90 * 86_400_000;
  const recentCommits = commits.filter((c) => Date.parse(c.commit?.committer?.date ?? "") >= since).length;
  const owner = repo.owner as { login: string; id: number };
  return {
    meta: {
      owner: owner.login,
      name: String(repo.name),
      fullName: String(repo.full_name),
      ownerId: String(owner.id),
      description: (repo.description as string | null) ?? null,
      homepage: (repo.homepage as string | null) || null,
      defaultBranch: branch,
      commitSha: head.sha,
      recentCommits,
      pushedAt: String(repo.pushed_at ?? repo.updated_at),
      createdAt: String(repo.created_at),
      stars: Number(repo.stargazers_count ?? 0),
      forks: Number(repo.forks_count ?? 0),
      openIssues: Number(repo.open_issues_count ?? 0),
      archived: Boolean(repo.archived),
      topics: Array.isArray(repo.topics) ? (repo.topics as string[]) : [],
    },
  };
}

export type FetchProgress = (event: { filesRead: number; filesPlanned: number; filesInTree: number }) => void;

/** Repos whose files add up to less than this are fetched as one tarball. */
// Measured: Django (46 MB) reads 3x faster by tarball than file by file; at
// Next.js size (164 MB) the two are about even, so larger repos read file by file.
export const TARBALL_MAX_BYTES = 120 * 1024 * 1024;
const RAW_CONCURRENCY = 48;
const RAW_TIMEOUT_MS = 10_000;

interface TreeResult {
  tree: TreeEntry[];
  totalBytes: number;
  truncated: boolean;
}

/** One call: every file in the repo with its size (FR-02). */
async function fetchTree(owner: string, name: string, sha: string): Promise<TreeResult> {
  const res = await gh(`/repos/${owner}/${name}/git/trees/${sha}?recursive=1`);
  const j = (await res.json()) as { tree?: { path: string; type: string; size?: number }[]; truncated?: boolean };
  const tree: TreeEntry[] = [];
  let totalBytes = 0;
  for (const e of j.tree ?? []) {
    if (e.type !== "blob") continue; // skips folders and submodules
    const size = e.size ?? 0;
    tree.push({ path: e.path, size });
    totalBytes += size;
  }
  return { tree, totalBytes, truncated: Boolean(j.truncated) };
}

interface ReadResult {
  files: Record<string, string>;
  /** Planned files that turned out to be binary. */
  binary: number;
  /** True when the deadline or a download error stopped reading early. */
  cutShort: boolean;
}

const decodeText = (bytes: Uint8Array) => new TextDecoder("utf-8", { fatal: false }).decode(bytes);

/** Small repos: one tarball download, keeping only the planned files. */
async function readViaTarball(
  owner: string,
  name: string,
  sha: string,
  wanted: Set<string>,
  deadline: number,
  progress: (n: number) => void,
): Promise<ReadResult> {
  const res = await gh(`/repos/${owner}/${name}/tarball/${sha}`);
  if (!res.body) throw new GitHubError("upstream", "GitHub returned an empty download.");
  const files: Record<string, string> = {};
  let binary = 0;
  let count = 0;
  const reader = new TarReader(
    (entry) => (wanted.has(entry.path) ? "keep" : "skip"),
    (entry, body) => {
      if (looksBinary(body)) {
        binary++;
        return;
      }
      files[entry.path] = decodeText(body);
      if (++count % 100 === 0) progress(count);
    },
  );
  const stream = res.body.pipeThrough(new DecompressionStream("gzip")).getReader();
  let cutShort = false;
  try {
    for (;;) {
      if (Date.now() > deadline) {
        cutShort = true;
        await stream.cancel();
        break;
      }
      const { done, value } = await stream.read();
      if (done) break;
      reader.push(value);
    }
  } catch {
    throw new GitHubError("upstream", "The repo download was interrupted. Try again.");
  }
  reader.end();
  return { files, binary, cutShort };
}

function rawUrl(owner: string, name: string, sha: string, path: string): string {
  const p = path.split("/").map(encodeURIComponent).join("/");
  return `https://raw.githubusercontent.com/${encodeURIComponent(owner)}/${encodeURIComponent(name)}/${sha}/${p}`;
}

/** Large repos: fetch only the planned files, in parallel, until the deadline. */
async function readViaRaw(
  owner: string,
  name: string,
  sha: string,
  paths: string[],
  deadline: number,
  progress: (n: number) => void,
): Promise<ReadResult> {
  const files: Record<string, string> = {};
  let binary = 0;
  let next = 0;
  let done = 0;
  let cutShort = false;
  const controller = new AbortController();
  const stopAt = setTimeout(() => {
    cutShort = true;
    controller.abort();
  }, Math.max(0, deadline - Date.now()));
  const auth: Record<string, string> = process.env.GITHUB_TOKEN ? { Authorization: `Bearer ${process.env.GITHUB_TOKEN}` } : {};

  async function worker() {
    while (next < paths.length && !controller.signal.aborted) {
      const path = paths[next++];
      try {
        const res = await fetch(rawUrl(owner, name, sha, path), {
          headers: { "User-Agent": "graveyard-broker", ...auth },
          signal: AbortSignal.any([controller.signal, AbortSignal.timeout(RAW_TIMEOUT_MS)]),
          cache: "no-store",
        });
        if (res.status === 429) {
          // Back off for the rest of this scan rather than hammer GitHub.
          cutShort = true;
          controller.abort();
          return;
        }
        if (!res.ok) continue;
        const bytes = new Uint8Array(await res.arrayBuffer());
        if (looksBinary(bytes)) binary++;
        else files[path] = decodeText(bytes);
      } catch {
        if (controller.signal.aborted) return;
        // A single failed file is skipped; coverage shows it as unread.
      }
      if (++done % 100 === 0) progress(done);
    }
  }

  await Promise.all(Array.from({ length: Math.min(RAW_CONCURRENCY, paths.length) }, worker));
  clearTimeout(stopAt);
  return { files, binary, cutShort };
}

export interface SnapshotOptions {
  /** Epoch ms after which reading stops and the scan is marked sampled. */
  deadline: number;
  onProgress?: FetchProgress;
  /** Force a strategy (benchmarks and tests). */
  strategy?: "tarball" | "raw";
}

/** Languages, recent commits, the full tree, then the planned file contents. */
export async function fetchSnapshot(head: RepoHead, opts: SnapshotOptions): Promise<RepoSnapshot> {
  const { owner, name, commitSha } = head.meta;
  const [languages, treeResult] = await Promise.all([
    gh(`/repos/${owner}/${name}/languages`).then((r) => r.json() as Promise<Record<string, number>>),
    fetchTree(owner, name, commitSha),
  ]);
  const { tree, totalBytes, truncated } = treeResult;
  const plan = planReads(tree);
  const report = (n: number) =>
    opts.onProgress?.({ filesRead: n, filesPlanned: plan.paths.length, filesInTree: tree.length });
  report(0);

  const strategy = opts.strategy ?? (totalBytes <= TARBALL_MAX_BYTES ? "tarball" : "raw");
  const result =
    strategy === "tarball"
      ? await readViaTarball(owner, name, commitSha, new Set(plan.paths), opts.deadline, report)
      : await readViaRaw(owner, name, commitSha, plan.paths, opts.deadline, report);
  report(Object.keys(result.files).length);

  return {
    meta: { ...head.meta, languages },
    tree,
    files: result.files,
    eligibleFiles: Math.max(0, plan.eligibleFiles - result.binary),
    sampled: plan.overBudget || result.cutShort || truncated,
    treeTruncated: truncated,
    strategy,
  };
}

// ---------------------------------------------------------------------------
// Repo picker (v0.7.0): a user's public repos. Uses the server's read-only
// token; never the user's OAuth token, so no extra GitHub permissions.
// ---------------------------------------------------------------------------

export interface UserRepo {
  name: string;
  fullName: string;
  url: string;
  description: string | null;
  pushedAt: string;
  stars: number;
  language: string | null;
  fork: boolean;
  archived: boolean;
}

const LOGIN = /^[A-Za-z0-9](?:[A-Za-z0-9]|-(?=[A-Za-z0-9])){0,38}$/;

export function isGithubLogin(v: unknown): v is string {
  return typeof v === "string" && LOGIN.test(v);
}

/** GitHub login for a numeric account id (from GitHub sign-in). */
export async function loginForGithubId(id: string): Promise<string | null> {
  if (!/^\d{1,20}$/.test(id)) return null;
  try {
    const u = (await (await gh(`/user/${id}`)).json()) as { login?: string };
    return isGithubLogin(u.login) ? u.login : null;
  } catch {
    return null;
  }
}

/** Up to 100 public, non-fork repos owned by `login`, most recently pushed first. */
export async function listUserRepos(login: string): Promise<UserRepo[]> {
  if (!isGithubLogin(login)) throw new GitHubError("not_found", "That isn't a valid GitHub username.");
  const rows = (await (await gh(`/users/${login}/repos?type=owner&sort=pushed&per_page=100`)).json()) as Record<string, unknown>[];
  return rows
    .filter((r) => !r.private)
    .map((r) => ({
      name: String(r.name),
      fullName: String(r.full_name),
      url: String(r.html_url),
      description: (r.description as string | null) ?? null,
      pushedAt: String(r.pushed_at ?? r.updated_at),
      stars: Number(r.stargazers_count ?? 0),
      language: (r.language as string | null) ?? null,
      fork: Boolean(r.fork),
      archived: Boolean(r.archived),
    }));
}
