// Project categories (v0.5.0). Shared by server and client: no secrets.
// Adapted from DataVendor's codebase types, extended for whole projects.

export const CATEGORIES = [
  { id: "saas-web", label: "SaaS and web apps", hint: "Web products with a frontend, often with accounts and billing" },
  { id: "mobile", label: "Mobile apps", hint: "iOS, Android, React Native, Flutter" },
  { id: "game", label: "Games", hint: "Unity, Godot, web games and game tools" },
  { id: "api-backend", label: "APIs and backends", hint: "Services and APIs without a frontend" },
  { id: "ai-agent", label: "AI and agent tools", hint: "LLM apps, agents, bots and AI integrations" },
  { id: "browser-extension", label: "Browser extensions", hint: "Chrome, Firefox and Safari extensions" },
  { id: "library-cli", label: "Libraries and CLIs", hint: "Packages, SDKs and command-line tools" },
  { id: "desktop", label: "Desktop apps", hint: "Electron, Tauri and native desktop apps" },
  { id: "monorepo", label: "Monorepos", hint: "Several apps or packages in one repo" },
  { id: "other", label: "Something else", hint: "Anything that doesn't fit above" },
] as const;

export type CategoryId = (typeof CATEGORIES)[number]["id"];
const IDS = new Set<string>(CATEGORIES.map((c) => c.id));

export function isCategoryId(v: unknown): v is CategoryId {
  return typeof v === "string" && IDS.has(v);
}

export function categoryLabel(id: string): string {
  return CATEGORIES.find((c) => c.id === id)?.label ?? "Something else";
}

/** Keep only known ids, deduplicated, in list order. */
export function cleanCategories(values: unknown[]): CategoryId[] {
  const wanted = new Set(values.filter(isCategoryId));
  return CATEGORIES.map((c) => c.id).filter((id) => wanted.has(id));
}
