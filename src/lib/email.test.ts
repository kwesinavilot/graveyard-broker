import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { sendEmail } from "./email";
import { newMessageMessage, resetPasswordMessage, unsubscribeToken, verifyUnsubscribeToken } from "./email-templates";

describe("email sending", () => {
  const fetchMock = vi.fn();
  beforeEach(() => {
    process.env.RESEND_API_KEY = "re_test";
    process.env.EMAIL_FROM = "Graveyard Broker <notify@example.com>";
    process.env.BETTER_AUTH_SECRET = "test-secret";
    process.env.BETTER_AUTH_URL = "https://gb.example.com";
    vi.stubGlobal("fetch", fetchMock);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    fetchMock.mockReset();
  });

  test("posts to Resend with from, to and a one-line subject", async () => {
    fetchMock.mockResolvedValue(new Response("{}", { status: 200 }));
    const ok = await sendEmail({ to: "a@b.co", subject: "Hi\r\nBcc: evil@x.co", text: "t" });
    expect(ok).toBe(true);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://api.resend.com/emails");
    const body = JSON.parse(init.body);
    expect(body).toMatchObject({ from: "Graveyard Broker <notify@example.com>", to: ["a@b.co"], subject: "Hi Bcc: evil@x.co" });
    expect(init.headers.Authorization).toBe("Bearer re_test");
  });

  test("provider errors and network failures return false instead of throwing", async () => {
    fetchMock.mockResolvedValueOnce(new Response("no", { status: 422 }));
    expect(await sendEmail({ to: "a@b.co", subject: "s", text: "t" })).toBe(false);
    fetchMock.mockRejectedValueOnce(new Error("down"));
    expect(await sendEmail({ to: "a@b.co", subject: "s", text: "t" })).toBe(false);
  });

  test("without a provider nothing is sent", async () => {
    delete process.env.RESEND_API_KEY;
    expect(await sendEmail({ to: "a@b.co", subject: "s", text: "t" })).toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test("rejects malformed recipients", async () => {
    expect(await sendEmail({ to: "a@b.co>, x@y.z", subject: "s", text: "t" })).toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("email templates", () => {
  beforeEach(() => {
    process.env.BETTER_AUTH_SECRET = "test-secret";
    process.env.BETTER_AUTH_URL = "https://gb.example.com";
  });

  test("user text is escaped in HTML", () => {
    const m = newMessageMessage({ to: "a@b.co", userId: "u1", senderName: "<b>Eve</b>", listingTitle: "X", body: '<script>alert(1)</script> "hi"', threadId: "t1" });
    expect(m.html).not.toContain("<script>");
    expect(m.html).toContain("&lt;script&gt;");
    expect(m.html).not.toContain("<b>Eve</b>");
    expect(m.text).toContain("https://gb.example.com/messages/t1");
  });

  test("notification emails carry one-click unsubscribe headers; account emails don't", () => {
    const n = newMessageMessage({ to: "a@b.co", userId: "u1", senderName: "Eve", listingTitle: "X", body: "hi", threadId: "t1" });
    expect(n.headers?.["List-Unsubscribe"]).toMatch(/^<https:\/\/gb\.example\.com\/api\/email\/unsubscribe\?u=u1&t=/);
    expect(n.headers?.["List-Unsubscribe-Post"]).toBe("List-Unsubscribe=One-Click");
    expect(resetPasswordMessage("a@b.co", "https://x").headers).toBeUndefined();
  });

  test("long messages are cut to an excerpt", () => {
    const n = newMessageMessage({ to: "a@b.co", userId: "u1", senderName: "Eve", listingTitle: "X", body: "word ".repeat(200), threadId: "t1" });
    expect(n.text).toContain("…");
    expect(n.text.length).toBeLessThan(1200);
  });

  test("unsubscribe tokens verify only for their user", () => {
    const t = unsubscribeToken("u1");
    expect(verifyUnsubscribeToken("u1", t)).toBe(true);
    expect(verifyUnsubscribeToken("u2", t)).toBe(false);
    expect(verifyUnsubscribeToken("u1", "short")).toBe(false);
  });
});
