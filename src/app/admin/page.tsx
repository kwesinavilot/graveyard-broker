import { desc, eq } from "drizzle-orm";
import { SubmitButton } from "@/components/submit-button";
import { FormSkeleton, Reveal } from "@/components/skeleton";
import type { Metadata } from "next";
import Link from "next/link";
import { db } from "@/db";
import { listings, reports } from "@/db/schema";
import { requireAdmin } from "@/lib/auth/session";
import { shortDate } from "@/lib/format";
import { PROVIDER_IDS, PROVIDERS } from "@/lib/llm/provider-ids";
import { getActiveModel, listProviderKeys } from "@/lib/llm/settings";
import { deleteKeyAction, resolveReportAction, saveKeyAction, setModelAction } from "./actions";

export const metadata: Metadata = { title: "Admin · Graveyard Broker", robots: { index: false } };

export default function AdminPage({ searchParams }: PageProps<"/admin">) {
  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-6 py-10">
      <h1 className="font-display text-3xl font-semibold">Admin</h1>
      <Reveal label="Loading" fallback={<div className="mt-6"><FormSkeleton fields={6} /></div>}>
        <Admin searchParams={searchParams} />
      </Reveal>
    </main>
  );
}

async function Admin({ searchParams }: Pick<PageProps<"/admin">, "searchParams">) {
  await requireAdmin();
  const sp = await searchParams;
  const notice = typeof sp.notice === "string" ? sp.notice.slice(0, 300) : null;
  const encryptionReady = Boolean(process.env.SETTINGS_ENCRYPTION_KEY);
  const [keys, active, openReports] = await Promise.all([
    encryptionReady ? listProviderKeys() : Promise.resolve([]),
    getActiveModel(),
    db
      .select({ report: reports, listingTitle: listings.title, listingSlug: listings.slug })
      .from(reports)
      .leftJoin(listings, eq(listings.id, reports.targetId))
      .where(eq(reports.status, "open"))
      .orderBy(desc(reports.createdAt))
      .limit(50),
  ]);
  const keyByProvider = new Map(keys.map((k) => [k.provider, k]));
  const input = "rounded-md border border-bone-muted/40 bg-slate px-3 py-2 text-sm";

  return (
    <div className="mt-6 flex flex-col gap-10">
      {notice && (
        <p role="status" className="rounded border border-amber/40 bg-amber/10 p-3 text-sm">
          {notice}
        </p>
      )}

      <section aria-labelledby="model-heading" className="rounded-lg border border-bone-muted/15 bg-slate-raised p-5">
        <h2 id="model-heading" className="font-display text-xl font-semibold">
          Listing model
        </h2>
        <p className="mt-1 text-sm text-bone-muted">
          {active ? (
            <>
              Active: <span className="font-mono text-bone">{active.provider}/{active.modelId}</span>
            </>
          ) : (
            "No model set. Listing drafts use the template until you choose one."
          )}
        </p>
        <form action={setModelAction} className="mt-4 flex flex-wrap items-end gap-3">
          <div className="flex flex-col gap-1">
            <label htmlFor="model-provider" className="text-sm">
              Provider
            </label>
            <select id="model-provider" name="provider" defaultValue={active?.provider ?? ""} className={input}>
              <option value="" disabled>
                Choose…
              </option>
              {PROVIDER_IDS.map((p) => (
                <option key={p} value={p} disabled={!keyByProvider.has(p)}>
                  {PROVIDERS[p].label}
                  {keyByProvider.has(p) ? "" : " (no key)"}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-1 flex-col gap-1">
            <label htmlFor="model-id" className="text-sm">
              Model id
            </label>
            <input id="model-id" name="modelId" defaultValue={active?.modelId ?? ""} placeholder="The provider's model id" className={`${input} font-mono`} />
          </div>
          <SubmitButton pendingLabel="Testing…" name="intent" value="test" className="rounded border border-bone-muted/30 px-3 py-2 text-sm">
            Test
          </SubmitButton>
          <SubmitButton pendingLabel="Saving…" name="intent" value="save" className="rounded-md bg-amber px-4 py-2 text-sm font-medium text-slate">
            Use this model
          </SubmitButton>
          {active && (
            <SubmitButton name="intent" value="clear" className="text-sm text-bone-muted underline">
              Clear
            </SubmitButton>
          )}
        </form>
        <p className="mt-2 text-xs text-bone-muted">
          Examples: {PROVIDER_IDS.map((p) => `${PROVIDERS[p].label} ${PROVIDERS[p].modelHint.replace("e.g. ", "")}`).join(" · ")}. Check each provider&apos;s docs for current ids, then press Test.
        </p>
      </section>

      <section aria-labelledby="keys-heading">
        <h2 id="keys-heading" className="font-display text-xl font-semibold">
          Provider API keys
        </h2>
        {!encryptionReady ? (
          <p role="alert" className="mt-3 rounded border border-red-400/40 bg-red-400/10 p-3 text-sm">
            SETTINGS_ENCRYPTION_KEY is not set, so keys can&apos;t be stored. Add it to the environment (openssl rand -base64 32) and redeploy.
          </p>
        ) : (
          <>
            <p className="mt-1 text-sm text-bone-muted">Keys are encrypted with AES-256-GCM before they are saved. Only the last 4 characters are ever shown.</p>
            <ul className="mt-4 grid gap-4 md:grid-cols-2">
              {PROVIDER_IDS.map((p) => {
                const k = keyByProvider.get(p);
                return (
                  <li key={p} className="rounded-lg border border-bone-muted/15 bg-slate-raised p-4">
                    <div className="flex items-center justify-between">
                      <h3 className="font-medium">{PROVIDERS[p].label}</h3>
                      <a href={PROVIDERS[p].keyUrl} target="_blank" rel="noopener noreferrer" className="text-xs text-bone-muted underline">
                        Get a key<span className="sr-only"> for {PROVIDERS[p].label} (opens in a new tab)</span>
                      </a>
                    </div>
                    <p className="mt-1 text-xs text-bone-muted">
                      {k ? (
                        <>
                          Saved key ending <span className="font-mono">…{k.last4}</span>, updated {shortDate(k.updatedAt)}
                        </>
                      ) : (
                        "No key saved"
                      )}
                    </p>
                    <form action={saveKeyAction} className="mt-3 flex gap-2">
                      <input type="hidden" name="provider" value={p} />
                      <label htmlFor={`key-${p}`} className="sr-only">
                        {k ? "Replace" : "Add"} {PROVIDERS[p].label} API key
                      </label>
                      <input id={`key-${p}`} name="apiKey" type="password" autoComplete="off" required placeholder={k ? "Replace key" : "Paste API key"} className={`${input} flex-1 font-mono`} />
                      <SubmitButton pendingLabel="Saving…" className="rounded border border-bone-muted/30 px-3 text-sm">
                        Save
                      </SubmitButton>
                    </form>
                    {k && (
                      <form action={deleteKeyAction.bind(null, p)} className="mt-2">
                        <SubmitButton className="text-xs text-bone-muted underline hover:text-amber">
                          Delete key
                        </SubmitButton>
                      </form>
                    )}
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </section>

      <section aria-labelledby="reports-heading">
        <h2 id="reports-heading" className="font-display text-xl font-semibold">
          Open reports ({openReports.length})
        </h2>
        {openReports.length === 0 ? (
          <p className="mt-2 text-sm text-bone-muted">Nothing to review.</p>
        ) : (
          <ul className="mt-3 flex flex-col gap-3">
            {openReports.map(({ report, listingTitle, listingSlug }) => (
              <li key={report.id} className="rounded-lg border border-bone-muted/15 bg-slate-raised p-4 text-sm">
                <p className="font-medium">
                  {report.targetType === "listing" ? (
                    <>
                      Listing:{" "}
                      {listingSlug ? (
                        <Link href={`/l/${listingSlug}`} className="underline">
                          {listingTitle}
                        </Link>
                      ) : (
                        (listingTitle ?? "unpublished or deleted")
                      )}
                    </>
                  ) : (
                    <>Conversation {report.targetId.slice(0, 8)}</>
                  )}{" "}
                  · {report.reason}
                </p>
                <p className="mt-1 whitespace-pre-wrap text-bone-muted">{report.details}</p>
                <p className="mt-1 text-xs text-bone-muted">
                  {shortDate(report.createdAt)}
                  {report.reporterEmail ? ` · from ${report.reporterEmail}` : ""}
                </p>
                <div className="mt-3 flex gap-3">
                  {report.targetType === "listing" && (
                    <form action={resolveReportAction.bind(null, report.id, true)}>
                      <SubmitButton className="rounded bg-red-400/20 px-3 py-1.5 text-red-200">
                        Take the listing down
                      </SubmitButton>
                    </form>
                  )}
                  <form action={resolveReportAction.bind(null, report.id, false)}>
                    <SubmitButton className="rounded border border-bone-muted/30 px-3 py-1.5">
                      Dismiss
                    </SubmitButton>
                  </form>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
