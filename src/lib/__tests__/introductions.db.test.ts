/**
 * P0-H prototype: the introduction protocol end to end against a fake
 * Telegram Bot API. Test accounts only; nothing reaches Telegram.
 */
import { describe, it, expect, vi, beforeAll, afterAll, beforeEach, afterEach } from "vitest";
import { hasTestDatabase, testSql, createUser, createListing, cleanup } from "@/test/db-fixtures";
import { fakeTelegram } from "@/test/telegram-mock";

const HOST_TG = 700001, SEEKER_TG = 700002;

describe.skipIf(!hasTestDatabase)("introductions (database, fake Telegram)", () => {
  const sql = hasTestDatabase ? testSql() : null!;
  let tg: ReturnType<typeof fakeTelegram>;
  let listingId: number;

  beforeAll(() => cleanup(sql));
  afterAll(async () => { await cleanup(sql); await sql.end(); });
  beforeEach(async () => {
    await cleanup(sql);
    vi.stubEnv("TELEGRAM_BOT_TOKEN", "123:fake");
    vi.stubEnv("INTRODUCTIONS_ENABLED", "true");
    tg = fakeTelegram();
    // Host has no public username; seeker has one.
    await createUser(sql, "itest_host", { telegramId: HOST_TG, handle: null });
    await createUser(sql, "itest_seeker", { telegramId: SEEKER_TG, handle: "@seeker_t" });
    listingId = await createListing(sql, "itest_host", "published", "Quiet room");
  });
  afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

  const lib = () => import("@/lib/introductions");
  const dmsTo = (chat: number) => tg.calls.filter((c) => c.method === "sendMessage" && c.params.chat_id === chat);

  it("request → bot asks the host with buttons → host declines → nothing shared", async () => {
    const { requestIntroduction, handleIntroCallback, callbackData } = await lib();
    const r = await requestIntroduction("itest_seeker", listingId, { kind: "username" });
    expect(r).toMatchObject({ ok: true, delivered: true });
    const ask = dmsTo(HOST_TG)[0];
    expect(String(ask.params.text)).not.toMatch(/seeker_t|@/); // nothing shared before acceptance
    const buttons = JSON.stringify(ask.params.reply_markup);
    expect(buttons).toMatch(/Decline/);
    expect(buttons).not.toMatch(/share my @username/); // host has no username to share

    await handleIntroCallback({ id: "cq1", from: { id: HOST_TG }, data: callbackData(r.ok ? r.id : 0, "decline") });
    const toSeeker = dmsTo(SEEKER_TG).map((c) => String(c.params.text)).join("\n");
    expect(toSeeker).toMatch(/isn't available/);
    expect(toSeeker).not.toMatch(/t\.me\/contact|Test itest_host/);
    expect((await sql`SELECT status FROM introductions`)[0].status).toBe("declined");
  });

  it("accept with a temporary link: each side gets only what the other chose; no username needed", async () => {
    const { requestIntroduction, respondToIntroduction } = await lib();
    const r = await requestIntroduction("itest_seeker", listingId, { kind: "username" });
    const id = r.ok ? r.id : 0;
    const res = await respondToIntroduction(id, "itest_host", "accept", { kind: "link", url: "https://t.me/contact/HostTemp1234" });
    expect(res).toEqual({ ok: true, status: "accepted" });
    const toSeeker = dmsTo(SEEKER_TG).map((c) => String(c.params.text)).join("\n");
    const toHost = dmsTo(HOST_TG).map((c) => String(c.params.text)).join("\n");
    expect(toSeeker).toMatch(/t\.me\/contact\/HostTemp1234/);
    expect(toHost).toMatch(/@seeker_t/);
    for (const text of [toSeeker, toHost]) expect(text).not.toMatch(/Teststraße|\+49|phone/i); // no address, no phone
  });

  it("only the recipient's own Telegram account can answer, and a double tap is harmless", async () => {
    const { requestIntroduction, handleIntroCallback, callbackData } = await lib();
    const r = await requestIntroduction("itest_seeker", listingId, { kind: "username" });
    const id = r.ok ? r.id : 0;
    await handleIntroCallback({ id: "x", from: { id: SEEKER_TG }, data: callbackData(id, "decline") });
    expect((await sql`SELECT status FROM introductions`)[0].status).toBe("pending");
    await handleIntroCallback({ id: "y", from: { id: HOST_TG }, data: callbackData(id, "decline") });
    await handleIntroCallback({ id: "z", from: { id: HOST_TG }, data: callbackData(id, "decline") });
    expect(dmsTo(SEEKER_TG)).toHaveLength(1);
  });

  it("block and stop-all prevent further requests", async () => {
    const { requestIntroduction, respondToIntroduction } = await lib();
    const r = await requestIntroduction("itest_seeker", listingId, { kind: "username" });
    await respondToIntroduction(r.ok ? r.id : 0, "itest_host", "block");
    expect(await requestIntroduction("itest_seeker", listingId, { kind: "username" })).toMatchObject({ ok: false, status: 409 });

    await createUser(sql, "itest_other", { telegramId: 700003 });
    await sql`UPDATE users SET intro_requests_paused = true WHERE id = 'itest_host'`;
    expect(await requestIntroduction("itest_other", listingId, { kind: "username" })).toMatchObject({ ok: false, status: 409 });
  });

  it("rate limits (DEC-3 proposal) and one pending request per pair", async () => {
    const { requestIntroduction } = await lib();
    expect((await requestIntroduction("itest_seeker", listingId, { kind: "username" })).ok).toBe(true);
    expect(await requestIntroduction("itest_seeker", listingId, { kind: "username" })).toMatchObject({ ok: false, status: 409 });
    for (let i = 0; i < 4; i++) {
      await createUser(sql, `itest_h${i}`, { telegramId: 710000 + i });
      const l = await createListing(sql, `itest_h${i}`, "published");
      expect((await requestIntroduction("itest_seeker", l, { kind: "username" })).ok).toBe(true);
    }
    await createUser(sql, "itest_h9", { telegramId: 719999 });
    const l = await createListing(sql, "itest_h9", "published");
    expect(await requestIntroduction("itest_seeker", l, { kind: "username" })).toMatchObject({ ok: false, status: 429 });
  });

  it("a host who blocked the bot still gets the request on the site; status recorded", async () => {
    tg.script((c) => c.params.chat_id === HOST_TG ? { ok: false, description: "Forbidden: bot was blocked by the user", error_code: 403 } : undefined);
    const { requestIntroduction, introductionsFor } = await lib();
    const r = await requestIntroduction("itest_seeker", listingId, { kind: "username" });
    expect(r).toMatchObject({ ok: true, delivered: false });
    expect((await sql`SELECT bot_dm_status FROM users WHERE id = 'itest_host'`)[0].bot_dm_status).toBe("blocked");
    expect(await introductionsFor("itest_host")).toEqual([expect.objectContaining({ incoming: true, status: "pending" })]);
  });

  it("is off unless INTRODUCTIONS_ENABLED=true (API answers 404)", async () => {
    vi.stubEnv("INTRODUCTIONS_ENABLED", "");
    const { POST } = await import("@/app/api/introductions/route");
    expect((await POST(new Request("http://x", { method: "POST", body: "{}" }))).status).toBe(404);
  });

  it("deleting either account removes its introductions", async () => {
    const { requestIntroduction } = await lib();
    await requestIntroduction("itest_seeker", listingId, { kind: "username" });
    await sql`DELETE FROM users WHERE id = 'itest_seeker'`;
    expect(await sql`SELECT 1 FROM introductions`).toHaveLength(0);
  });
});
