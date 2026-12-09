/**
 * Paid-publishing bot messages (src/lib/member-notices.ts), against the real
 * database with a fake Telegram (src/test/telegram-mock.ts) and fixed clocks.
 */
import { describe, it, expect, vi, beforeAll, afterAll, beforeEach, afterEach } from "vitest";
import { hasTestDatabase, testSql, createUser, cleanup } from "@/test/db-fixtures";
import { fakeTelegram } from "@/test/telegram-mock";

const CHARGING = "2027-01-11";
const at = (iso: string) => new Date(iso);
const ANNOUNCE_DAY = at("2026-12-10T05:00:00+01:00");
const REMINDER_DAY = at("2027-01-04T05:00:00+01:00");

describe.skipIf(!hasTestDatabase)("member notices (database, mocked Telegram)", () => {
  const sql = hasTestDatabase ? testSql() : null!;
  let tg: ReturnType<typeof fakeTelegram>;
  const notices = () => import("@/lib/member-notices");
  const dmsTo = (telegramId: number) => tg.sends().filter((c) => c.params.chat_id === telegramId);
  const membership = (userId: string, startsAt: string, endsAt: string) =>
    sql`INSERT INTO publishing_memberships (user_id, starts_at, ends_at, source)
      VALUES (${userId}, ${startsAt}, ${endsAt}, 'admin') RETURNING id`;

  beforeAll(() => cleanup(sql));
  afterAll(async () => { await cleanup(sql); await sql.end(); });
  beforeEach(async () => {
    vi.stubEnv("TELEGRAM_BOT_TOKEN", "123:fake");
    vi.stubEnv("CHARGING_STARTS", CHARGING);
    tg = fakeTelegram();
    await cleanup(sql);
    await createUser(sql, "itest_anna", { telegramId: 990001 });
  });
  afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

  it("announces once to reachable members only, with the date", async () => {
    await createUser(sql, "itest_pending", { telegramId: 990002 });
    await sql`UPDATE users SET member_status = 'pending' WHERE id = 'itest_pending'`;
    await createUser(sql, "itest_banned", { telegramId: 990003 });
    await sql`UPDATE users SET is_banned = true WHERE id = 'itest_banned'`;
    await createUser(sql, "itest_blocked", { telegramId: 990004 });
    await sql`UPDATE users SET bot_dm_status = 'blocked' WHERE id = 'itest_blocked'`;
    await createUser(sql, "itest_no_tg");
    await createUser(sql, "itest_paid", { telegramId: 990005 });
    await membership("itest_paid", "2026-12-01T00:00:00Z", "2027-12-01T00:00:00Z");

    const { sendMemberNotices } = await notices();
    const first = await sendMemberNotices(ANNOUNCE_DAY);
    expect(first).toEqual({ sent: 1, blocked: 0, retry: 0 });
    expect(dmsTo(990001)).toHaveLength(1);
    expect(String(dmsTo(990001)[0].params.text)).toMatch(/Paid publishing starts on 11 Jan 2027/);
    expect(tg.sends()).toHaveLength(1);

    await sendMemberNotices(ANNOUNCE_DAY);
    await sendMemberNotices(at("2026-12-20T05:00:00+01:00"));
    expect(tg.sends()).toHaveLength(1);
  });

  it("reminds once in the last week, and announces again if the date moves", async () => {
    const { sendMemberNotices } = await notices();
    await sendMemberNotices(ANNOUNCE_DAY);
    await sendMemberNotices(REMINDER_DAY);
    await sendMemberNotices(at("2027-01-08T05:00:00+01:00"));
    const texts = dmsTo(990001).map((c) => String(c.params.text));
    expect(texts).toHaveLength(2);
    expect(texts[1]).toMatch(/Reminder: paid publishing starts in 7 days, on 11 Jan 2027/);

    vi.stubEnv("CHARGING_STARTS", "2027-02-01");
    await sendMemberNotices(at("2027-01-09T05:00:00+01:00"));
    expect(String(dmsTo(990001).at(-1)!.params.text)).toMatch(/starts on 1 Feb 2027/);
  });

  it("sends nothing once charging has started, without a date, or without the bot", async () => {
    const { sendMemberNotices } = await notices();
    expect(await sendMemberNotices(at("2027-01-11T05:00:00+01:00"))).toEqual({ sent: 0, blocked: 0, retry: 0 });
    vi.stubEnv("CHARGING_STARTS", "");
    await sendMemberNotices(ANNOUNCE_DAY);
    vi.stubEnv("CHARGING_STARTS", CHARGING);
    vi.stubEnv("TELEGRAM_BOT_TOKEN", "");
    await sendMemberNotices(ANNOUNCE_DAY);
    expect(tg.sends()).toHaveLength(0);
    expect(await sql`SELECT * FROM bot_notices WHERE user_id = 'itest_anna'`).toHaveLength(0);
  });

  it("someone who blocked the bot is marked and not tried again", async () => {
    tg.script(() => ({ ok: false, description: "Forbidden: bot was blocked by the user", error_code: 403 }));
    const { sendMemberNotices } = await notices();
    expect(await sendMemberNotices(ANNOUNCE_DAY)).toEqual({ sent: 0, blocked: 1, retry: 0 });
    const [u] = await sql`SELECT bot_dm_status FROM users WHERE id = 'itest_anna'`;
    expect(u.bot_dm_status).toBe("blocked");
    tg.script(() => undefined);
    await sendMemberNotices(REMINDER_DAY);
    expect(tg.sends()).toHaveLength(1); // only the blocked attempt
  });

  it("a send Telegram didn't answer is retried the next day", async () => {
    tg.script(() => "timeout");
    const { sendMemberNotices } = await notices();
    expect(await sendMemberNotices(ANNOUNCE_DAY)).toEqual({ sent: 0, blocked: 0, retry: 1 });
    expect(await sql`SELECT * FROM bot_notices WHERE user_id = 'itest_anna'`).toHaveLength(0);
    tg.script(() => undefined);
    expect(await sendMemberNotices(at("2026-12-11T05:00:00+01:00"))).toEqual({ sent: 1, blocked: 0, retry: 0 });
  });

  describe("membership ending", () => {
    // Paid membership ending at the start of 1 Mar 2027 (Berlin): last day 28 Feb.
    const ENDS = "2027-03-01T00:00:00+01:00";
    beforeEach(async () => {
      await membership("itest_anna", "2026-03-01T00:00:00+01:00", ENDS);
    });
    const membershipDms = () => dmsTo(990001).map((c) => String(c.params.text)).filter((t) => /publishing access (runs|ended)/.test(t));

    it("tells them two weeks before and after it ended, once each", async () => {
      const { sendMemberNotices } = await notices();
      await sendMemberNotices(at("2027-02-10T05:00:00+01:00")); // too early
      expect(membershipDms()).toHaveLength(0);
      await sendMemberNotices(at("2027-02-16T05:00:00+01:00"));
      await sendMemberNotices(at("2027-02-20T05:00:00+01:00"));
      expect(membershipDms()).toEqual([expect.stringMatching(/runs until <b>28 Feb 2027<\/b>/)]);
      await sendMemberNotices(at("2027-03-01T05:00:00+01:00"));
      await sendMemberNotices(at("2027-03-03T05:00:00+01:00"));
      expect(membershipDms()).toHaveLength(2);
      expect(membershipDms()[1]).toMatch(/ended on <b>28 Feb 2027<\/b>/);
    });

    it("says nothing if they already renewed", async () => {
      await membership("itest_anna", ENDS, "2028-03-01T00:00:00+01:00");
      const { sendMemberNotices } = await notices();
      await sendMemberNotices(at("2027-02-20T05:00:00+01:00"));
      await sendMemberNotices(at("2027-03-03T05:00:00+01:00"));
      expect(membershipDms()).toHaveLength(0);
    });

    it("doesn't announce an end long past", async () => {
      const { sendMemberNotices } = await notices();
      await sendMemberNotices(at("2027-03-20T05:00:00+01:00"));
      expect(membershipDms()).toHaveLength(0);
    });

    it("says nothing about a membership that ends while posting is still free", async () => {
      vi.stubEnv("CHARGING_STARTS", "2027-06-01");
      const { sendMemberNotices } = await notices();
      await sendMemberNotices(at("2027-02-20T05:00:00+01:00"));
      await sendMemberNotices(at("2027-03-03T05:00:00+01:00"));
      expect(membershipDms()).toHaveLength(0);
    });
  });
});
