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
