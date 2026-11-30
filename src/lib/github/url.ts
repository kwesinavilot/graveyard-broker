// FR-01 / NFR-04: strict repo URL validation before any outbound request.
// Only https://github.com/{owner}/{repo} (optional trailing "/" or ".git") is
// accepted, so user input can never point the server at another host.

export interface RepoRef {
  owner: string;
  name: string;
  /** Lowercase "owner/name", used as the cache key. */
  fullName: string;
  url: string;
}

// GitHub usernames: 1-39 chars, alphanumeric or single hyphens, no leading hyphen.
const OWNER = /^[A-Za-z0-9](?:[A-Za-z0-9]|-(?=[A-Za-z0-9])){0,38}$/;
// Repo names: letters, digits, ".", "-", "_", up to 100 chars, not "." or "..".
const NAME = /^[A-Za-z0-9._-]{1,100}$/;

export function parseRepoUrl(input: string): RepoRef | null {
  const trimmed = input.trim();
  if (trimmed.length > 200) return null;

  let url: URL;
  try {
    url = new URL(trimmed);
  } catch {
    return null;
  }
  if (url.protocol !== "https:") return null;
  if (url.hostname !== "github.com" && url.hostname !== "www.github.com") return null;
  if (url.port || url.username || url.password || url.search || url.hash) return null;

  const parts = url.pathname.replace(/\/$/, "").split("/").filter(Boolean);
  if (parts.length !== 2) return null;

  const owner = parts[0];
  const name = parts[1].replace(/\.git$/, "");
  if (!OWNER.test(owner) || !NAME.test(name) || name === "." || name === "..") return null;

  return {
    owner,
    name,
    fullName: `${owner}/${name}`.toLowerCase(),
    url: `https://github.com/${owner}/${name}`,
  };
}
