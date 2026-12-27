import { randomUUID } from "node:crypto";
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, createListing, createRequest, createUser, hasTestDatabase, testSql } from "@/test/db-fixtures";
import { fakeTelegram } from "@/test/telegram-mock";
import { todayInBerlin } from "@/lib/dates";

const mocks = vi.hoisted(() => ({
  mail: vi.fn(async (..._: unknown[]) => true), outcome: vi.fn(), later: [] as (() => unknown)[],
}));
vi.mock("@/lib/billing-email", async original => ({ ...await original<typeof import("@/lib/billing-email")>(), sendAccountEmail: mocks.mail }));
vi.mock("next/server", async original => ({ ...await original<typeof import("next/server")>(), after: (task: () => unknown) => { mocks.later.push(task); } }));
vi.mock("@/lib/hq-session", () => ({
  requireHqWrite: async () => ({ id: "itest_hq_news", role: "owner" }), hqCanWrite: () => true,
  recordHqAudit: vi.fn(), recordHqOutcome: mocks.outcome, requireHqIdentityAccess: vi.fn(),
}));

const member = "itest_moderation_news";
const inbox = "news@example.test";

describe.skipIf(!hasTestDatabase)("telling members what the team decided", () => {
  const db = hasTestDatabase ? testSql() : null!;
  let bot: ReturnType<typeof fakeTelegram>;
  const direct = () => bot.sends().filter(call => call.params.chat_id === 990202).map(call => String(call.params.text));
  const emails = () => mocks.mail.mock.calls.map(call => ({ to: call[1], text: String(call[3]), scenario: (call[4] as { scenario: string }).scenario }));
  const post = async (route: "/api/admin" | "/api/admin/members", body: object) => {
    const { POST } = route === "/api/admin" ? await import("@/app/api/admin/route") : await import("@/app/api/admin/members/route");
    const response = await POST(new Request("http://localhost", { method: "POST", body: JSON.stringify(body) }));
    for (const task of mocks.later.splice(0)) await task();
    return response.status;
  };

  beforeEach(async () => {
    await cleanup(db);
    mocks.mail.mockClear(); mocks.outcome.mockClear(); mocks.later.length = 0;
    vi.stubEnv("TELEGRAM_BOT_TOKEN", "test-bot");
    bot = fakeTelegram();
    await createUser(db, member, { telegramId: 990202 });
    await db`update users set account_email=${inbox}, account_email_verified_at=now() where id=${member}`;
  });
  afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });
  afterAll(async () => { await cleanup(db); await db.end(); });

  it("tells a suspended member by Telegram and email, without the internal note", async () => {
    const offer = await createListing(db, member, "published");
    await db`update listings set launch_entitled=true where id=${offer}`;
    expect(await post("/api/admin/members", { action: "suspend", target: member, reason: "We’re checking a report.", notes: "Private note" })).toBe(200);
    expect(direct()).toEqual([expect.stringContaining("We’re checking a report.")]);
    expect(emails()).toEqual([{ to: inbox, scenario: "account-suspended", text: expect.stringContaining("We’re checking a report.") }]);
    expect(direct()[0] + emails()[0].text).not.toContain("Private note");
    expect(mocks.outcome).toHaveBeenCalledWith("itest_hq_news", "member-moderation-notice:sent", member);

    expect(await post("/api/admin/members", { action: "restore", target: member, reason: "Sorted" })).toBe(200);
    expect(direct()[1]).toContain("Good to have you back!");
    expect(direct()[1]).toContain("One of your posts is back online.");
    expect(direct()[1]).not.toContain("Sorted");
    expect(emails()).toHaveLength(1);
  });

  it("still suspends without a reason and records when nobody could be reached", async () => {
    await db`update users set telegram_id=null, account_email_verified_at=null where id=${member}`;
    expect(await post("/api/admin/members", { action: "suspend", target: member })).toBe(200);
    expect(emails()).toEqual([]);
    expect(mocks.outcome).toHaveBeenCalledWith("itest_hq_news", "member-moderation-notice:needs-review", member);
  });

  it("tells the owner about a hidden and a restored post by Telegram only", async () => {
    const offer = await createListing(db, member, "published");
    await db`update listings set launch_entitled=true, title='Sunny <room>' where id=${offer}`;
    expect(await post("/api/admin", { action: "hide", listingId: offer, reasonCode: "pricing", notes: "Private note" })).toBe(200);
    expect(direct()[0]).toContain("“Sunny &lt;room&gt;” is hidden");
    expect(direct()[0]).toContain("The price doesn’t look fair to us.");
    expect(direct()[0]).not.toContain("Private note");
    expect(await post("/api/admin", { action: "unhide", listingId: offer, reason: "Price changed" })).toBe(200);
    expect(direct()[1]).toContain("is online again.");
    expect(emails()).toEqual([]);
  });

  it("emails about a post when Telegram can't deliver, and doesn't claim a draft is online", async () => {
    await db`update users set telegram_id=null where id=${member}`;
    const search = await createRequest(db, member, "paused");
    expect(await post("/api/admin", { action: "hide", postKind: "search", listingId: search, reasonCode: "other", reason: "Contact details in the text." })).toBe(200);
    expect(await post("/api/admin", { action: "unhide", postKind: "search", listingId: search, reason: "Fixed" })).toBe(200);
    expect(emails().map(mail => mail.scenario)).toEqual(["post-hidden", "post-restored"]);
    expect(emails()[0].text).toContain("Your home search is hidden from other members for now.\n\nContact details in the text.");
    expect(emails()[1].text).toContain("just as it was before we hid it");
  });

  it("asks for a stay review in different words the second time", async () => {
    const guest = "itest_moderation_guest";
    await createUser(db, guest);
    const offer = await createListing(db, member, "published");
    const today = todayInBerlin();
    const arrangement = randomUUID();
    await db`insert into stays (listing_id, listing_title, host_id, guest_id, arrangement_id, starts_on, ends_on)
      values (${offer}, 'Synthetic flat', ${member}, ${guest}, ${arrangement}, ${today - 20}, ${today})`;
    const { sendMemberNotices } = await import("@/lib/member-notices");
    const at = (days: number) => new Date(Date.now() + days * 86_400_000);
    await sendMemberNotices(at(0));
    await sendMemberNotices(at(11));
    await sendMemberNotices(at(12));
    const { formatDay } = await import("@/lib/dates");
    const asked = direct().filter(text => /story/.test(text));
    expect(asked).toHaveLength(2);
    expect(asked[0]).toContain("How was sharing your home?");
    expect(asked[1]).toContain(`until ${formatDay(today + 13)}`);
  });
});
