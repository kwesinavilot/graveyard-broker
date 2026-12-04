// One-off messages after a server action redirect (v0.10.0).
// `?notice=<text>` carries the message; `&tone=error` marks errors, which stay
// on screen until dismissed. Everything else fades on its own.

export type NoticeTone = "success" | "error";

export function withNotice(path: string, message: string, tone: NoticeTone = "success"): string {
  const url = new URL(path, "http://x");
  url.searchParams.set("notice", message.slice(0, 200));
  if (tone === "error") url.searchParams.set("tone", "error");
  else url.searchParams.delete("tone");
  return `${url.pathname}${url.search}`;
}

export function readNotice(sp: Record<string, string | string[] | undefined>): { message: string; tone: NoticeTone } | null {
  const message = typeof sp.notice === "string" ? sp.notice.slice(0, 200) : "";
  if (!message) return null;
  return { message, tone: sp.tone === "error" ? "error" : "success" };
}
