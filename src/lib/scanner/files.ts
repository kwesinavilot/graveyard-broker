// FR-02 file selection: skip binaries, vendored folders and big files, then
// read the most useful files first so a capped scan still sees what matters.

export const MAX_FILE_BYTES = 200 * 1024;
/** Read budget per scan. Large repos are read most-useful-first up to these limits. */
export const MAX_FILES_READ = 10_000;
export const MAX_TEXT_BYTES = 48 * 1024 * 1024;

export interface ReadPlan {
  /** Paths to read, most useful first. */
  paths: string[];
  plannedBytes: number;
  /** Text files that passed the filters (the denominator for coverage). */
  eligibleFiles: number;
  /** True when the budget left eligible files unread. */
  overBudget: boolean;
}

/** Choose which files to read from the full tree, within the read budget. */
export function planReads(
  tree: { path: string; size: number }[],
  maxFiles = MAX_FILES_READ,
  maxBytes = MAX_TEXT_BYTES,
): ReadPlan {
  const eligible = tree.filter((t) => isEligible(t.path, t.size));
  eligible.sort((a, b) => readPriority(a.path) - readPriority(b.path) || a.size - b.size || a.path.localeCompare(b.path));
  const paths: string[] = [];
  let bytes = 0;
  for (const f of eligible) {
    if (paths.length >= maxFiles) break;
    if (bytes + f.size > maxBytes) continue; // smaller files further down may still fit
    paths.push(f.path);
    bytes += f.size;
  }
  return { paths, plannedBytes: bytes, eligibleFiles: eligible.length, overBudget: paths.length < eligible.length };
}

const VENDORED_DIRS = new Set([
  "node_modules",
  "vendor",
  "bower_components",
  "third_party",
  "third-party",
  "dist",
  "build",
  "out",
  ".next",
  ".nuxt",
  "coverage",
  "target",
  "__pycache__",
  ".venv",
  "venv",
  "env",
  "Pods",
  ".git",
  ".gradle",
  ".idea",
  ".terraform",
]);

const BINARY_EXT = new Set([
  "png", "jpg", "jpeg", "gif", "webp", "bmp", "ico", "icns", "tif", "tiff", "psd", "ai", "sketch", "fig",
  "mp3", "mp4", "wav", "ogg", "flac", "mov", "avi", "mkv", "webm", "m4a",
  "zip", "gz", "tgz", "bz2", "xz", "7z", "rar", "tar", "jar", "war", "ear", "apk", "aab", "ipa", "dmg", "iso",
  "exe", "dll", "so", "dylib", "a", "o", "obj", "class", "pyc", "pyo", "wasm", "bin", "dat", "db", "sqlite", "sqlite3",
  "woff", "woff2", "ttf", "otf", "eot",
  "pdf", "doc", "docx", "xls", "xlsx", "ppt", "pptx", "key", "numbers", "pages",
  "lock", "min.js", "map",
]);

// Lockfiles are huge and add nothing the manifests don't already say.
const SKIP_NAMES = new Set([
  "package-lock.json",
  "yarn.lock",
  "pnpm-lock.yaml",
  "bun.lockb",
  "composer.lock",
  "Gemfile.lock",
  "Cargo.lock",
  "poetry.lock",
  "go.sum",
  ".DS_Store",
]);

export function extensionOf(path: string): string {
  const base = path.split("/").pop() ?? "";
  if (base.endsWith(".min.js")) return "min.js";
  const dot = base.lastIndexOf(".");
  return dot > 0 ? base.slice(dot + 1).toLowerCase() : "";
}

export function isEligible(path: string, size: number): boolean {
  if (size > MAX_FILE_BYTES) return false;
  const parts = path.split("/");
  const base = parts[parts.length - 1];
  if (SKIP_NAMES.has(base)) return false;
  if (parts.slice(0, -1).some((d) => VENDORED_DIRS.has(d))) return false;
  if (BINARY_EXT.has(extensionOf(path))) return false;
  return true;
}

export const MANIFEST_NAMES = new Set([
  "package.json",
  "requirements.txt",
  "go.mod",
  "Cargo.toml",
  "composer.json",
  "Gemfile",
  "pyproject.toml",
]);

/** Lower number = read earlier. */
export function readPriority(path: string): number {
  const parts = path.split("/");
  const base = parts[parts.length - 1];
  const depth = parts.length - 1;
  const lower = base.toLowerCase();
  if (/^(license|licence|copying)(\.|$)/.test(lower)) return 0;
  if (depth === 0 && lower.startsWith("readme")) return 0;
  if (MANIFEST_NAMES.has(base)) return 1 + depth;
  if (lower.startsWith(".env") || /(^|\.)(secrets?|credentials?)(\.|$)/.test(lower)) return 1;
  if (path.startsWith(".github/workflows/") || lower === ".gitlab-ci.yml") return 2;
  if (/\.(ya?ml|json|toml|ini|cfg|conf|properties|xml)$/.test(lower)) return 3 + depth;
  return 5 + depth;
}

/** Text check on decoded content: reject files with NUL bytes. */
export function looksBinary(bytes: Uint8Array): boolean {
  const n = Math.min(bytes.length, 8000);
  for (let i = 0; i < n; i++) if (bytes[i] === 0) return true;
  return false;
}
