import { AGREEMENTS, currentVersion, findVersion, isAgreementId } from "@/lib/agreements";

// GET /legal/:doc/download?v=<version> -> the exact text of that version.
export async function GET(request: Request, ctx: RouteContext<"/legal/[doc]/download">): Promise<Response> {
  const { doc } = await ctx.params;
  if (!isAgreementId(doc)) return new Response("Not found", { status: 404 });
  const v = new URL(request.url).searchParams.get("v");
  const version = v ? findVersion(doc, v) : currentVersion(doc);
  if (!version) return new Response("Not found", { status: 404 });
  const text = `# ${AGREEMENTS[doc].title}\n\nVersion ${version.version} · effective ${version.effective}\n\n${version.body}\n`;
  return new Response(text, {
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
      "Content-Disposition": `attachment; filename="graveyard-broker-${doc}-${version.version}.md"`,
      "Cache-Control": "public, max-age=3600",
    },
  });
}
