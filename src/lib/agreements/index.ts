import "server-only";
import { createHash } from "node:crypto";
import { and, desc, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { agreementAcceptances } from "@/db/schema";
import { hashIdentifier } from "@/lib/crypto";
import { AGREEMENT_IDS, AGREEMENTS, type AgreementId } from "./texts";

export { AGREEMENT_IDS, AGREEMENTS, type AgreementId } from "./texts";

// Versioned agreements (v0.6.0). A version id is the first 7 hex characters of
// the SHA-256 of the document's text, so any change to the words is a new version.

export interface AgreementVersion {
  id: AgreementId;
  title: string;
  version: string;
  effective: string;
  body: string;
}

function versionId(body: string): string {
  return createHash("sha256").update(body).digest("hex").slice(0, 7);
}

export function isAgreementId(v: unknown): v is AgreementId {
  return typeof v === "string" && (AGREEMENT_IDS as readonly string[]).includes(v);
}

export function allVersions(id: AgreementId): AgreementVersion[] {
  const def = AGREEMENTS[id];
  return def.versions.map((v) => ({ id, title: def.title, version: versionId(v.body), effective: v.effective, body: v.body }));
}

export function currentVersion(id: AgreementId): AgreementVersion {
  return allVersions(id).at(-1)!;
}

export function findVersion(id: AgreementId, version: string): AgreementVersion | null {
  return allVersions(id).find((v) => v.version === version) ?? null;
}

/** Which of these documents the user has accepted in their current version. */
export async function acceptedCurrent(userId: string, ids: AgreementId[]): Promise<Set<AgreementId>> {
  if (ids.length === 0) return new Set();
  const rows = await db
    .select({ doc: agreementAcceptances.doc, version: agreementAcceptances.version })
    .from(agreementAcceptances)
    .where(and(eq(agreementAcceptances.userId, userId), inArray(agreementAcceptances.doc, ids)));
  return new Set(ids.filter((id) => rows.some((r) => r.doc === id && r.version === currentVersion(id).version)));
}

/** Record acceptance of the current versions. Idempotent. */
export async function recordAcceptance(userId: string, ids: AgreementId[], ip: string): Promise<void> {
  const ipHash = hashIdentifier(`ip:${ip}`);
  for (const id of ids) {
    if (!AGREEMENTS[id].acceptable) continue;
    await db
      .insert(agreementAcceptances)
      .values({ userId, doc: id, version: currentVersion(id).version, ipHash })
      .onConflictDoNothing();
  }
}

export async function listAcceptances(userId: string) {
  const rows = await db.select().from(agreementAcceptances).where(eq(agreementAcceptances.userId, userId)).orderBy(desc(agreementAcceptances.acceptedAt));
  return rows
    .filter((r) => isAgreementId(r.doc))
    .map((r) => {
      const v = findVersion(r.doc as AgreementId, r.version);
      return {
        doc: r.doc as AgreementId,
        title: AGREEMENTS[r.doc as AgreementId].title,
        version: r.version,
        effective: v?.effective ?? null,
        acceptedAt: r.acceptedAt,
        current: r.version === currentVersion(r.doc as AgreementId).version,
      };
    });
}
