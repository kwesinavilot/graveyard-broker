// Suggest a project category from the scan (v0.5.0). Pure; the seller confirms.

import type { CategoryId } from "@/lib/categories";
import type { Dependency } from "./types";

const has = (names: Set<string>, ...xs: string[]) => xs.some((x) => names.has(x));

export function suggestCategory(paths: string[], files: Record<string, string>, deps: Dependency[], languages: Record<string, number>): CategoryId {
  const names = new Set(deps.filter((d) => !d.dev).map((d) => d.name.toLowerCase()));
  const pathSet = new Set(paths);
  const anyPath = (re: RegExp) => paths.some((p) => re.test(p));
  const lang = Object.entries(languages).sort((a, b) => b[1] - a[1])[0]?.[0] ?? "";

  // Several apps or packages in one repo.
  const rootPkg = safeJson(files["package.json"]);
  const manifests = paths.filter((p) => /(^|\/)(package\.json|Cargo\.toml|go\.mod|pyproject\.toml)$/.test(p) && p.includes("/") && !p.includes("node_modules/"));
  if (
    pathSet.has("pnpm-workspace.yaml") || pathSet.has("turbo.json") || pathSet.has("lerna.json") || pathSet.has("nx.json") ||
    Boolean(rootPkg?.workspaces) || manifests.filter((p) => /^(packages|apps|services|crates)\//.test(p)).length >= 2
  ) return "monorepo";

  // Games.
  if (pathSet.has("project.godot") || anyPath(/^(Assets\/.*\.unity|ProjectSettings\/ProjectVersion\.txt)$/) || anyPath(/\.uproject$/) ||
      has(names, "phaser", "pixi.js", "kaboom", "excalibur", "pygame", "bevy", "macroquad", "love") || lang === "GDScript") return "game";

  // Browser extensions: a manifest.json with manifest_version.
  if (paths.some((p) => /(^|\/)manifest\.json$/.test(p) && /"manifest_version"\s*:/.test(files[p] ?? "")) || has(names, "wxt", "plasmo", "webextension-polyfill")) return "browser-extension";

  // Mobile.
  if (has(names, "react-native", "expo") || pathSet.has("pubspec.yaml") || anyPath(/^(android\/app\/build\.gradle|ios\/[^/]+\.xcodeproj\/)/) ||
      anyPath(/\.xcodeproj\//) || ["Swift", "Kotlin", "Dart", "Objective-C"].includes(lang)) return "mobile";

  // Desktop.
  if (has(names, "electron", "@tauri-apps/api") || pathSet.has("src-tauri/tauri.conf.json")) return "desktop";

  // AI and agents.
  if (has(names, "openai", "@anthropic-ai/sdk", "anthropic", "langchain", "@langchain/core", "llamaindex", "llama-index", "ai", "@ai-sdk/openai", "transformers", "crewai", "autogen", "ollama")) return "ai-agent";

  const web = has(names, "next", "react", "react-dom", "vue", "nuxt", "svelte", "@sveltejs/kit", "@angular/core", "astro", "remix", "@remix-run/react", "django", "rails", "laravel/framework", "flask-login");
  if (web) return "saas-web";

  const server = has(names, "express", "fastify", "koa", "hono", "@nestjs/core", "fastapi", "flask", "github.com/gin-gonic/gin", "github.com/labstack/echo/v4", "github.com/gofiber/fiber/v2", "actix-web", "axum", "rocket");
  if (server) return "api-backend";

  // Libraries and command-line tools.
  // A published npm package (not private) is a library even without "main"/"bin".
  const npmLib = rootPkg && !rootPkg.private && (rootPkg.bin || rootPkg.main || rootPkg.exports || rootPkg.module || rootPkg.files || pathSet.has("index.js") || pathSet.has("index.ts"));
  const pyLib = pathSet.has("setup.py") || (pathSet.has("pyproject.toml") && /^\[project\]/m.test(files["pyproject.toml"] ?? ""));
  if (npmLib || pyLib || anyPath(/^cmd\//) ||
      (pathSet.has("Cargo.toml") && /\[lib\]|\[\[bin\]\]/.test(files["Cargo.toml"] ?? ""))) return "library-cli";

  return "other";
}

function safeJson(s: string | undefined): Record<string, unknown> | null {
  if (!s) return null;
  try {
    return JSON.parse(s) as Record<string, unknown>;
  } catch {
    return null;
  }
}
