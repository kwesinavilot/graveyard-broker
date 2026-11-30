// Classify step: detect the stack from manifests and GitHub's language stats.

import type { Dependency } from "./types";

const FRAMEWORKS: Record<string, string> = {
  next: "Next.js",
  react: "React",
  vue: "Vue",
  nuxt: "Nuxt",
  svelte: "Svelte",
  "@sveltejs/kit": "SvelteKit",
  "@angular/core": "Angular",
  express: "Express",
  fastify: "Fastify",
  "@nestjs/core": "NestJS",
  electron: "Electron",
  "react-native": "React Native",
  expo: "Expo",
  tailwindcss: "Tailwind CSS",
  prisma: "Prisma",
  "drizzle-orm": "Drizzle",
  mongoose: "MongoDB",
  pg: "PostgreSQL",
  postgres: "PostgreSQL",
  mysql2: "MySQL",
  django: "Django",
  flask: "Flask",
  fastapi: "FastAPI",
  sqlalchemy: "SQLAlchemy",
  rails: "Ruby on Rails",
  sinatra: "Sinatra",
  "laravel/framework": "Laravel",
  "symfony/symfony": "Symfony",
  "github.com/gin-gonic/gin": "Gin",
  "github.com/labstack/echo/v4": "Echo",
  "github.com/gofiber/fiber/v2": "Fiber",
  actix_web: "Actix Web",
  "actix-web": "Actix Web",
  axum: "Axum",
  rocket: "Rocket",
  tokio: "Tokio",
};

const MANIFEST_LANG: Record<string, string> = {
  "package.json": "JavaScript/TypeScript",
  "requirements.txt": "Python",
  "pyproject.toml": "Python",
  "go.mod": "Go",
  "Cargo.toml": "Rust",
  "composer.json": "PHP",
  Gemfile: "Ruby",
};

export function detectStack(languages: Record<string, number>, deps: Dependency[], manifests: string[]): string[] {
  const out: string[] = [];
  const total = Object.values(languages).reduce((a, b) => a + b, 0) || 1;
  for (const [lang, bytes] of Object.entries(languages).sort((a, b) => b[1] - a[1])) {
    if (bytes / total >= 0.05 && out.length < 4) out.push(lang);
  }
  if (out.length === 0) {
    for (const m of manifests) {
      const lang = MANIFEST_LANG[m.split("/").pop() ?? ""];
      if (lang && !out.includes(lang)) out.push(lang);
    }
  }
  for (const d of deps) {
    const fw = FRAMEWORKS[d.name];
    if (fw && !d.dev && !out.includes(fw)) out.push(fw);
  }
  return out.slice(0, 10);
}

/** Stack popularity band, an input to the verdict and value range. */
export function stackBand(stack: string[]): "high" | "medium" | "low" {
  const high = ["TypeScript", "JavaScript", "Python", "Go", "Next.js", "React", "Django", "FastAPI", "Ruby on Rails", "Laravel", "Rust"];
  const medium = ["Ruby", "PHP", "Java", "Kotlin", "Swift", "Dart", "C#", "Vue", "Svelte", "Elixir", "Scala"];
  if (stack.some((s) => high.includes(s))) return "high";
  if (stack.some((s) => medium.includes(s))) return "medium";
  return "low";
}
