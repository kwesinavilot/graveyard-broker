export function money(n: number): string {
  return `$${n.toLocaleString("en-US")}`;
}

export function range(low: number, high: number): string {
  return `${money(low)} to ${money(high)}`;
}

export function shortDate(d: Date | string): string {
  return new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

export function relativeDays(days: number): string {
  if (days < 1) return "today";
  if (days < 60) return `${days} days ago`;
  if (days < 730) return `${Math.round(days / 30)} months ago`;
  return `${Math.round(days / 365)} years ago`;
}

export function githubBlobUrl(fullName: string, sha: string, path: string, line?: number | null): string {
  const p = path.split("/").map(encodeURIComponent).join("/");
  return `https://github.com/${fullName}/blob/${sha}/${p}${line ? `#L${line}` : ""}`;
}
