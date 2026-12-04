import "server-only";

export type SocialProvider = "github" | "google";

// A provider is enabled only when both its client id and secret are set,
// so email and password works on its own before the OAuth apps exist.
export const enabledSocialProviders: SocialProvider[] = [
  process.env.GITHUB_CLIENT_ID && process.env.GITHUB_CLIENT_SECRET ? "github" : null,
  process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET ? "google" : null,
].filter((p): p is SocialProvider => p !== null);

export const requireEmailVerification =
  process.env.AUTH_REQUIRE_EMAIL_VERIFICATION === "true";

/**
 * Origins allowed to call /api/auth (v0.12.0). Better Auth rejects other
 * origins with "Invalid origin". Besides BETTER_AUTH_URL (trusted by Better
 * Auth itself) and BETTER_AUTH_TRUSTED_ORIGINS (comma-separated, also read by
 * Better Auth), we trust:
 * - the www / non-www twin of BETTER_AUTH_URL,
 * - this deployment's own Vercel URLs (production, branch and deployment),
 * - localhost and 127.0.0.1 on the same port in development.
 */
export function computeTrustedOrigins(env: Record<string, string | undefined> = process.env): string[] {
  const out = new Set<string>();
  const add = (v: string | undefined) => {
    if (!v) return;
    try {
      out.add(new URL(v.startsWith("http") ? v : `https://${v}`).origin);
    } catch {
      // ignore malformed values
    }
  };
  if (env.BETTER_AUTH_URL) {
    try {
      const u = new URL(env.BETTER_AUTH_URL);
      add(u.origin);
      const twin = new URL(u.origin);
      twin.hostname = u.hostname.startsWith("www.") ? u.hostname.slice(4) : `www.${u.hostname}`;
      if (!["localhost", "127.0.0.1"].includes(u.hostname)) add(twin.origin);
      if (env.NODE_ENV !== "production" && (u.hostname === "localhost" || u.hostname === "127.0.0.1")) {
        const port = u.port ? `:${u.port}` : "";
        add(`${u.protocol}//localhost${port}`);
        add(`${u.protocol}//127.0.0.1${port}`);
      }
    } catch {
      // ignore
    }
  }
  add(env.VERCEL_PROJECT_PRODUCTION_URL);
  add(env.VERCEL_BRANCH_URL);
  add(env.VERCEL_URL);
  return [...out];
}
