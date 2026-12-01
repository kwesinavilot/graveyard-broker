import "server-only";
import { isEligible, looksBinary, MAX_FILES_READ, readPriority } from "@/lib/scanner/files";
import type { RepoMeta, RepoSnapshot, TreeEntry } from "@/lib/scanner/types";
import { TarReader } from "./tar";
import type { RepoRef } from "./url";

// FR-02 / FR-03. All GitHub reads go through here, with a server-side
// read-only token. Requests only ever target api.github.com and the
// codeload redirect GitHub returns for tarballs.

const API = "https://api.github.com";
const MAX_UNPACKED_BYTES = 160 * 1024 * 1024; // stop unpacking beyond this
const MAX_KEPT_BYTES = 12 * 1024 * 1024; // text kept in memory before selection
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
  meta: Omit<RepoMeta, "languages" | "recentCommits">;
}

/** Two cheap calls: repo metadata and the default branch's head commit. */
export async function fetchRepoHead(ref: RepoRef): Promise<RepoHead> {
  const repo = (await (await gh(`/repos/${ref.owner}/${ref.name}`)).json()) as Record<string, unknown>;
  if (repo.private) throw new GitHubError("private", "This repo is private. Only public repos can be scanned.");
  const branch = String(repo.default_branch ?? "main");
  const commit = (await (
    await gh(`/repos/${ref.owner}/${ref.name}/commits/${encodeURIComponent(branch)}`)
  ).json()) as { sha?: string };
  if (!commit.sha) throw new GitHubError("empty", "This repo has no commits.");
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
      commitSha: commit.sha,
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

export interface FetchProgress {
  (event: { step: "reading"; filesRead: number; filesInTree: number }): void;
}

/** Languages, recent commit count and the tarball (one download for all files). */
export async function fetchSnapshot(head: RepoHead, onProgress?: FetchProgress): Promise<RepoSnapshot> {
  const { owner, name, commitSha, defaultBranch } = head.meta;
  const since = new Date(Date.now() - 90 * 86_400_000).toISOString();
  const [languages, commits] = await Promise.all([
    gh(`/repos/${owner}/${name}/languages`).then((r) => r.json() as Promise<Record<string, number>>),
    gh(
      `/repos/${owner}/${name}/commits?sha=${encodeURIComponent(defaultBranch)}&since=${since}&per_page=100`,
    ).then((r) => r.json() as Promise<unknown[]>),
  ]);

  const res = await gh(`/repos/${owner}/${name}/tarball/${commitSha}`);
  if (!res.body) throw new GitHubError("upstream", "GitHub returned an empty download.");

  const tree: TreeEntry[] = [];
  const kept: Record<string, string> = {};
  let keptBytes = 0;
  let eligible = 0;
  let sampled = false;
  const textDecoder = new TextDecoder("utf-8", { fatal: false });

  const reader = new TarReader(
    (entry) => {
      tree.push(entry);
      if (!isEligible(entry.path, entry.size)) return "skip";
      eligible++;
      if (keptBytes + entry.size > MAX_KEPT_BYTES) {
        sampled = true;
        return "skip";
      }
      keptBytes += entry.size;
      return "keep";
    },
    (entry, body) => {
      if (looksBinary(body)) {
        eligible--;
        return;
      }
      kept[entry.path] = textDecoder.decode(body);
      if (Object.keys(kept).length % 50 === 0) {
        onProgress?.({ step: "reading", filesRead: Object.keys(kept).length, filesInTree: tree.length });
      }
    },
  );

  const stream = res.body.pipeThrough(new DecompressionStream("gzip"));
  const streamReader = stream.getReader();
  let downloaded = 0;
  try {
    for (;;) {
      const { done, value } = await streamReader.read();
      if (done) break;
      downloaded += value.length;
      reader.push(value);
      if (downloaded > MAX_UNPACKED_BYTES) {
        // Size guard: stop and report the scan as sampled.
        sampled = true;
        await streamReader.cancel();
        break;
      }
    }
  } catch {
    throw new GitHubError("upstream", "The repo download was interrupted. Try again.");
  }
  reader.end();

  // Keep the most useful files when over the read cap.
  const paths = Object.keys(kept).sort((a, b) => readPriority(a) - readPriority(b) || a.localeCompare(b));
  const files: Record<string, string> = {};
  for (const p of paths.slice(0, MAX_FILES_READ)) files[p] = kept[p];
  if (paths.length > MAX_FILES_READ) sampled = true;

  onProgress?.({ step: "reading", filesRead: Object.keys(files).length, filesInTree: tree.length });

  return {
    meta: { ...head.meta, languages, recentCommits: Array.isArray(commits) ? commits.length : 0 },
    tree,
    files,
    eligibleFiles: Math.max(eligible, Object.keys(files).length),
    sampled,
  };
}
