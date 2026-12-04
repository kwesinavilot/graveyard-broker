import { describe, expect, test } from "vitest";
import { sampleIntel, sampleSnapshot, SAMPLE_NOW } from "@/lib/sample";
import { buildReport } from "./assemble";
import { suggestCategory } from "./category";
import { parseManifests } from "./deps";

const deps = (names: string[]) => names.map((name) => ({ name, ecosystem: "npm" as const, spec: "1.0.0", version: "1.0.0", dev: false, manifest: "package.json", line: 1 }));

describe("category suggestion (v0.5.0)", () => {
  test.each([
    ["monorepo", ["pnpm-workspace.yaml", "apps/web/package.json"], {}, ["next"]],
    ["game", ["project.godot", "main.gd"], {}, []],
    ["browser-extension", ["manifest.json", "popup.js"], { "manifest.json": '{"manifest_version": 3}' }, []],
    ["mobile", ["App.tsx", "package.json"], {}, ["react-native"]],
    ["desktop", ["main.js"], {}, ["electron", "react"]],
    ["ai-agent", ["index.ts"], {}, ["openai", "express"]],
    ["saas-web", ["app/page.tsx"], {}, ["next", "react"]],
    ["api-backend", ["server.js"], {}, ["express"]],
    ["library-cli", ["package.json", "index.js"], { "package.json": '{"bin": {"x": "index.js"}}' }, []],
    ["library-cli", ["package.json", "index.js"], { "package.json": '{"name": "morgan", "files": ["index.js"]}' }, ["debug"]],
    ["other", ["package.json", "index.js"], { "package.json": '{"name": "site", "private": true}' }, []],
    ["other", ["notes.txt"], {}, []],
  ])("%s", (expected, paths, files, names) => {
    expect(suggestCategory(paths as string[], files as Record<string, string>, deps(names as string[]), {})).toBe(expected);
  });

  test("the sample repo (Next.js invoicing app) is SaaS / web", () => {
    const snap = sampleSnapshot();
    expect(buildReport(snap, parseManifests(snap.files), sampleIntel(), SAMPLE_NOW).suggestedCategory).toBe("saas-web");
  });
});
