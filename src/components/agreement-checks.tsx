import Link from "next/link";
import { acceptedCurrent, AGREEMENTS, currentVersion, type AgreementId } from "@/lib/agreements";

// Checkbox per agreement the user hasn't accepted in its current version
// (named agree-<id>, checked on the server by requireAgreements).
export async function AgreementChecks({ userId, ids }: { userId: string; ids: AgreementId[] }) {
  const have = await acceptedCurrent(userId, ids);
  return (
    <div className="flex flex-col gap-2 text-sm">
      {ids.map((id) => {
        const v = currentVersion(id);
        const link = (
          <Link href={`/legal/${id}`} target="_blank" className="text-amber underline">
            {AGREEMENTS[id].title}
            <span className="sr-only"> (opens in a new tab)</span>
          </Link>
        );
        return have.has(id) ? (
          <p key={id} className="text-bone-muted">
            <span aria-hidden="true">✓ </span>
            {link} accepted <span className="font-mono text-xs">({v.version})</span>
          </p>
        ) : (
          <label key={id} className="flex gap-2">
            <input type="checkbox" name={`agree-${id}`} required className="mt-1" />
            <span>
              I accept the {link} <span className="font-mono text-xs text-bone-muted">(version {v.version})</span>.
            </span>
          </label>
        );
      })}
    </div>
  );
}
