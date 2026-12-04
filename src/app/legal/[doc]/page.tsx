import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PlainDoc } from "@/components/plain-doc";
import { Bone, Reveal } from "@/components/skeleton";
import { AGREEMENT_IDS, AGREEMENTS, allVersions, currentVersion, findVersion, isAgreementId } from "@/lib/agreements";
import { shortDate } from "@/lib/format";

export async function generateMetadata({ params }: PageProps<"/legal/[doc]">): Promise<Metadata> {
  const { doc } = await params;
  return { title: isAgreementId(doc) ? `${AGREEMENTS[doc].title} · Graveyard Broker` : "Not found" };
}

export default function LegalPage({ params, searchParams }: PageProps<"/legal/[doc]">) {
  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-6 py-10">
      <Reveal label="Loading" fallback={<Bone className="h-96 w-full" />}>
        <Doc params={params} searchParams={searchParams} />
      </Reveal>
    </main>
  );
}

async function Doc({ params, searchParams }: Pick<PageProps<"/legal/[doc]">, "params" | "searchParams">) {
  const { doc } = await params;
  const sp = await searchParams;
  if (!isAgreementId(doc)) notFound();
  const v = typeof sp.v === "string" ? findVersion(doc, sp.v) : currentVersion(doc);
  if (!v) notFound();
  const isCurrent = v.version === currentVersion(doc).version;
  const older = allVersions(doc).filter((x) => x.version !== v.version);

  return (
    <article className="flex flex-col gap-6">
      <header className="flex flex-col gap-2">
        <nav aria-label="Legal documents" className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-bone-muted">
          {AGREEMENT_IDS.map((id) => (
            <Link key={id} href={`/legal/${id}`} aria-current={id === doc ? "page" : undefined} className={id === doc ? "text-amber" : "hover:text-amber"}>
              {AGREEMENTS[id].title}
            </Link>
          ))}
        </nav>
        <h1 className="font-display text-3xl font-semibold">{v.title}</h1>
        <p className="text-sm text-bone-muted">
          Version <span className="font-mono">{v.version}</span> · effective {shortDate(v.effective)}
          {!isCurrent && " · an older version"}
        </p>
        <a href={`/legal/${doc}/download?v=${v.version}`} className="self-start text-sm text-amber underline">
          Download this version (.md)
        </a>
      </header>
      <PlainDoc body={v.body} />
      {older.length > 0 && (
        <p className="text-xs text-bone-muted">
          Other versions:{" "}
          {older.map((o) => (
            <Link key={o.version} href={`/legal/${doc}?v=${o.version}`} className="mr-2 underline">
              {o.version} ({o.effective})
            </Link>
          ))}
        </p>
      )}
    </article>
  );
}
