import { describe, expect, test } from "vitest";
import { AGREEMENT_IDS, allVersions, currentVersion, findVersion, isAgreementId } from ".";
import { AGREEMENTS } from "./texts";

describe("versioned agreements (v0.6.0)", () => {
  test("every document has a 7-character content-hash version and an effective date", () => {
    for (const id of AGREEMENT_IDS) {
      const v = currentVersion(id);
      expect(v.version).toMatch(/^[0-9a-f]{7}$/);
      expect(v.effective).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(v.body.startsWith("This is a draft.")).toBe(true);
    }
  });
  test("versions are stable for the same text and change when text changes", () => {
    const before = currentVersion("seller-agreement").version;
    expect(currentVersion("seller-agreement").version).toBe(before);
    AGREEMENTS["seller-agreement"].versions.push({ effective: "2027-01-01", body: AGREEMENTS["seller-agreement"].versions[0].body + "\n\nNew clause." });
    expect(currentVersion("seller-agreement").version).not.toBe(before);
    expect(findVersion("seller-agreement", before)?.effective).toBe("2026-12-04");
    expect(allVersions("seller-agreement")).toHaveLength(2);
    AGREEMENTS["seller-agreement"].versions.pop();
  });
  test("ids", () => {
    expect(isAgreementId("mutual-nda")).toBe(true);
    expect(isAgreementId("../etc/passwd")).toBe(false);
    expect(AGREEMENTS["privacy-policy"].acceptable).toBe(false);
  });
});
