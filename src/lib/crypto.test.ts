import { randomBytes } from "node:crypto";
import { beforeAll, describe, expect, test } from "vitest";
import { decryptSecret, encryptSecret, hashIdentifier } from "./crypto";

// FR-23: admin API keys are encrypted at rest.
describe("settings encryption", () => {
  beforeAll(() => {
    process.env.SETTINGS_ENCRYPTION_KEY = randomBytes(32).toString("base64");
    process.env.BETTER_AUTH_SECRET = "test-secret";
  });

  test("round-trips and never contains the plain value", () => {
    const sealed = encryptSecret("sk-live-abc123");
    expect(sealed).not.toContain("abc123");
    expect(decryptSecret(sealed)).toBe("sk-live-abc123");
  });

  test("uses a fresh IV each time", () => {
    expect(encryptSecret("same")).not.toBe(encryptSecret("same"));
  });

  test("tampered ciphertext is rejected", () => {
    const [v, iv, tag, ct] = encryptSecret("value").split(".");
    const flipped = ct.slice(0, -2) + (ct.endsWith("A") ? "BB" : "AA");
    expect(() => decryptSecret([v, iv, tag, flipped].join("."))).toThrow();
  });

  test("a different key cannot decrypt", () => {
    const sealed = encryptSecret("value");
    process.env.SETTINGS_ENCRYPTION_KEY = randomBytes(32).toString("base64");
    expect(() => decryptSecret(sealed)).toThrow();
  });

  test("identifier hashes are stable and not the raw value", () => {
    expect(hashIdentifier("ip:1.2.3.4")).toBe(hashIdentifier("ip:1.2.3.4"));
    expect(hashIdentifier("ip:1.2.3.4")).not.toContain("1.2.3.4");
  });
});
