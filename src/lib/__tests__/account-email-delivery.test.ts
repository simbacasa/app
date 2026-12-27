import { afterEach, expect, it, vi } from "vitest";
import { accountEmailDeliveryAvailable, sendAccountEmail } from "../billing-email";

const stranger = "someone@example.com";
const tester = "tester@example.com";

function env(values: Record<string, string>) {
  vi.stubEnv("ZEPTOMAIL_SEND_TOKEN", "token");
  vi.stubEnv("RESEND_API_KEY", "");
  vi.stubEnv("MEMBERSHIP_TEST_EMAILS", tester);
  for (const [key, value] of Object.entries(values)) vi.stubEnv(key, value);
}

vi.mock("@/db", () => ({
  getDb: () => ({
    insert: () => ({ values: () => ({ onConflictDoUpdate: () => ({ returning: async () => [{ key: "test" }] }) }) }),
    update: () => ({ set: () => ({ where: async () => undefined }) }),
  }),
}));

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

// Testers use their own addresses. With a one-inbox limit, only one staging account could confirm its email.
it("sends to anyone on hosted staging", () => {
  env({ NODE_ENV: "production", VERCEL_ENV: "preview" });
  expect(accountEmailDeliveryAvailable(stranger)).toBe(true);
  env({ NODE_ENV: "production", VERCEL_ENV: "", APP_ENV: "staging" });
  expect(accountEmailDeliveryAvailable(stranger)).toBe(true);
});

it("keeps local staging setups to test inboxes", () => {
  env({ NODE_ENV: "development", VERCEL_ENV: "", STAGING_TRANSACTIONAL_EMAIL_RECIPIENTS: "hello@simbacasa.com" });
  expect(accountEmailDeliveryAvailable(stranger)).toBe(false);
  expect(accountEmailDeliveryAvailable("hello@simbacasa.com")).toBe(true);
});

it("only sends to test inboxes in local development", () => {
  env({ NODE_ENV: "development", VERCEL_ENV: "" });
  expect(accountEmailDeliveryAvailable(stranger)).toBe(false);
  expect(accountEmailDeliveryAvailable(tester)).toBe(true);
});

it("sends to anyone in production, with no switch", () => {
  env({ NODE_ENV: "production", VERCEL_ENV: "production" });
  expect(accountEmailDeliveryAvailable(stranger)).toBe(true);
});

it("sends nothing without an email provider", () => {
  env({ NODE_ENV: "production", VERCEL_ENV: "preview", ZEPTOMAIL_SEND_TOKEN: "" });
  expect(accountEmailDeliveryAvailable(stranger)).toBe(false);
});

it("never sends account emails to reserved .invalid addresses", () => {
  env({ VERCEL_ENV: "preview" });
  expect(accountEmailDeliveryAvailable("tg_123@users.telegram.invalid")).toBe(false);
  expect(accountEmailDeliveryAvailable(stranger)).toBe(true);
});


it.each([
  ["Zoho", "token", "", { address: "hello@simbacasa.com", name: "SimbaCasa 🦁" }],
  ["Resend", "", "token", "SimbaCasa 🦁 <hello@simbacasa.com>"],
] as const)("sends the display name and clean legacy subject through %s", async (_, zoho, resend, from) => {
  env({ NODE_ENV: "development", VERCEL_ENV: "", APP_ENV: "" });
  vi.stubEnv("STAGING_TRANSACTIONAL_EMAIL_RECIPIENTS", undefined);
  vi.stubEnv("ZEPTOMAIL_SEND_TOKEN", zoho);
  vi.stubEnv("RESEND_API_KEY", resend);
  vi.stubEnv("MEMBERSHIP_EMAIL_FROM", "hello@simbacasa.com");
  const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(Response.json({ request_id: "synthetic" }));
  vi.stubGlobal("fetch", fetchMock);

  expect(await sendAccountEmail("test", tester, "SimbaCasa 🦁 — Confirm your email address", "Test body")).toBe(true);
  const payload = JSON.parse(String(fetchMock.mock.calls[0][1]?.body));
  expect(payload).toMatchObject({ from, subject: "Confirm your email address" });
  expect(payload).not.toHaveProperty("reply_to");
});

const creditNote = { number: "SC-1-CN-01", pdf: "https://pay.stripe.com/credit_notes/x/pdf" };
const refundMail = () => {
  const text = "Refund amount: €10.96";
  return sendAccountEmail("refund:re_1", tester, "Refund", text, {
    scenario: "refund-confirmed", locale: "en", creditNote, delivery: { en: { text }, de: { text: "Erstattung" } } });
};

it("attaches Stripe's credit note to our refund email", async () => {
  env({ NODE_ENV: "development", VERCEL_ENV: "" });
  const fetch = vi.fn(async (url: unknown, _init?: RequestInit) => String(url).startsWith("https://pay.stripe.com")
    ? new Response("%PDF-1.7") : Response.json({ request_id: "ok" }));
  vi.stubGlobal("fetch", fetch);
  expect(await refundMail()).toBe(true);
  const sent = JSON.parse(String(fetch.mock.calls[1][1]?.body));
  expect(sent.attachments).toEqual([{
    name: "simbacasa-credit-note-SC-1-CN-01.pdf", mime_type: "application/pdf", content: Buffer.from("%PDF-1.7").toString("base64"),
  }]);
  expect(sent.htmlbody).toContain("Your credit note SC-1-CN-01 is attached.");
});

it("sends the refund email with a link when the credit note can't be fetched", async () => {
  env({ NODE_ENV: "development", VERCEL_ENV: "" });
  const fetch = vi.fn(async (url: unknown, _init?: RequestInit) => String(url).startsWith("https://pay.stripe.com")
    ? new Response("", { status: 500 }) : Response.json({ request_id: "ok" }));
  vi.stubGlobal("fetch", fetch);
  expect(await refundMail()).toBe(true);
  const sent = JSON.parse(String(fetch.mock.calls[1][1]?.body));
  expect(sent.attachments).toBeUndefined();
  expect(sent.textbody).toContain(creditNote.pdf);
});
