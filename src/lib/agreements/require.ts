import "server-only";
import { clientIp } from "@/lib/request";
import { acceptedCurrent, AGREEMENTS, recordAcceptance, type AgreementId } from "./index";

/**
 * Server-side gate for actions that need agreements. Each document not yet
 * accepted in its current version must be ticked in the form as `agree-<id>`.
 * Returns an error message, or null once everything is accepted (and recorded).
 */
export async function requireAgreements(userId: string, ids: AgreementId[], form: FormData): Promise<string | null> {
  const have = await acceptedCurrent(userId, ids);
  const missing = ids.filter((id) => !have.has(id));
  const unticked = missing.filter((id) => form.get(`agree-${id}`) !== "on");
  if (unticked.length > 0) return `Accept the ${unticked.map((id) => AGREEMENTS[id].title).join(" and ")} to continue.`;
  if (missing.length > 0) await recordAcceptance(userId, missing, await clientIp());
  return null;
}
