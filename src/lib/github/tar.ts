// Minimal streaming tar reader for GitHub tarballs (ustar + pax + GNU long names).
// Calls onEntry for every regular file; onEntry decides whether to keep the body.

export interface TarEntry {
  path: string;
  size: number;
}

type Decision = "keep" | "skip";

const BLOCK = 512;
const decoder = new TextDecoder();

function readString(buf: Uint8Array, start: number, len: number): string {
  let end = start;
  while (end < start + len && buf[end] !== 0) end++;
  return decoder.decode(buf.subarray(start, end));
}

function readOctal(buf: Uint8Array, start: number, len: number): number {
  // Base-256 encoding for very large sizes (high bit set).
  if (buf[start] & 0x80) {
    let n = 0;
    for (let i = start + 1; i < start + len; i++) n = n * 256 + buf[i];
    return n;
  }
  const s = readString(buf, start, len).trim();
  return s ? parseInt(s, 8) : 0;
}

function parsePax(body: Uint8Array): Record<string, string> {
  const out: Record<string, string> = {};
  const text = decoder.decode(body);
  let i = 0;
  while (i < text.length) {
    const space = text.indexOf(" ", i);
    if (space < 0) break;
    const len = parseInt(text.slice(i, space), 10);
    if (!len) break;
    const record = text.slice(space + 1, i + len - 1);
    const eq = record.indexOf("=");
    if (eq > 0) out[record.slice(0, eq)] = record.slice(eq + 1);
    i += len;
  }
  return out;
}

/**
 * Feed decompressed chunks with push(); call end() at the end.
 * Kept file bodies are passed to onFile.
 */
export class TarReader {
  private buf = new Uint8Array(0);
  private pending: { entry: TarEntry; type: string; remaining: number; padded: number; keep: boolean; chunks: Uint8Array[] } | null =
    null;
  private nextPath: string | null = null;
  private done = false;

  constructor(
    private onEntry: (entry: TarEntry) => Decision,
    private onFile: (entry: TarEntry, body: Uint8Array) => void,
  ) {}

  push(chunk: Uint8Array): void {
    if (this.done) return;
    const merged = new Uint8Array(this.buf.length + chunk.length);
    merged.set(this.buf);
    merged.set(chunk, this.buf.length);
    this.buf = merged;
    this.drain();
  }

  private drain(): void {
    let offset = 0;
    while (!this.done) {
      if (this.pending) {
        const p = this.pending;
        const available = this.buf.length - offset;
        if (available <= 0) break;
        const take = Math.min(available, p.padded);
        if (p.keep || p.type !== "file") {
          const dataTake = Math.min(take, p.remaining);
          if (dataTake > 0) p.chunks.push(this.buf.slice(offset, offset + dataTake));
          p.remaining -= dataTake;
        } else {
          p.remaining = Math.max(0, p.remaining - take);
        }
        p.padded -= take;
        offset += take;
        if (p.padded === 0) this.finishEntry();
        continue;
      }
      if (this.buf.length - offset < BLOCK) break;
      const header = this.buf.subarray(offset, offset + BLOCK);
      offset += BLOCK;
      if (header.every((b) => b === 0)) {
        this.done = true;
        break;
      }
      const name = readString(header, 0, 100);
      const size = readOctal(header, 124, 12);
      const typeflag = String.fromCharCode(header[156] || 48);
      const prefix = readString(header, 345, 155);
      const padded = Math.ceil(size / BLOCK) * BLOCK;
      let path = this.nextPath ?? (prefix ? `${prefix}/${name}` : name);
      this.nextPath = null;

      let type: string;
      if (typeflag === "x") type = "pax";
      else if (typeflag === "g") type = "global";
      else if (typeflag === "L") type = "longname";
      else if (typeflag === "0" || typeflag === "\0" || typeflag === "7") type = "file";
      else type = "other";

      if (type === "file") {
        path = path.replace(/^[^/]+\//, ""); // strip GitHub's "owner-repo-sha/" root
      }
      const entry = { path, size };
      const keep = type === "file" && path !== "" ? this.onEntry(entry) === "keep" : false;
      this.pending = { entry, type, remaining: size, padded, keep, chunks: [] };
      if (padded === 0) this.finishEntry();
    }
    this.buf = this.buf.slice(offset);
  }

  private finishEntry(): void {
    const p = this.pending!;
    this.pending = null;
    const body = concat(p.chunks);
    if (p.type === "pax") {
      const pax = parsePax(body);
      if (pax.path) this.nextPath = pax.path;
    } else if (p.type === "longname") {
      this.nextPath = readString(body, 0, body.length);
    } else if (p.type === "file" && p.keep) {
      this.onFile(p.entry, body);
    }
  }

  end(): void {
    this.done = true;
  }
}

function concat(chunks: Uint8Array[]): Uint8Array {
  const total = chunks.reduce((n, c) => n + c.length, 0);
  const out = new Uint8Array(total);
  let o = 0;
  for (const c of chunks) {
    out.set(c, o);
    o += c.length;
  }
  return out;
}
