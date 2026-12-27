/**
 * Private stay feedback (src/lib/stay-feedback.ts) against the real database,
 * with a fake Telegram and fixed clocks: when it's asked, one answer per
 * person, privacy, flags for the team, the bot reminder and account deletion.
 */
import { describe, it, expect, vi, beforeAll, afterAll, beforeEach, afterEach } from "vitest";
import { hasTestDatabase, testSql, createUser, cleanup } from "@/test/db-fixtures";
import { fakeTelegram } from "@/test/telegram-mock";
import { todayInBerlin } from "@/lib/dates";

const at = (iso: string) => new Date(iso);
const END_MOMENT = at("2027-03-01T12:00:00+01:00");
const END = todayInBerlin(END_MOMENT);
const dayAfter = (n: number) => new Date(END_MOMENT.getTime() + n * 86_400_000);

describe.skipIf(!hasTestDatabase)("stay feedback (database, fake Telegram)", () => {
  const sql = hasTestDatabase ? testSql() : null!;
  let tg: ReturnType<typeof fakeTelegram>;
  const lib = () => import("@/lib/stay-feedback");
  const dmsTo = (telegramId: number) => tg.sends().filter((c) => c.params.chat_id === telegramId);

  async function stay(guestId: string | null = "itest_guest", endsOn: number | null = END) {
    const [row] = await sql<{ id: number }[]>`INSERT INTO stays (listing_title, host_id, guest_id, starts_on, ends_on)
      VALUES ('Sunny room', 'itest_host', ${guestId}, ${endsOn === null ? null : endsOn - 14}, ${endsOn}) RETURNING id`;
    return row.id;
  }

  beforeAll(() => cleanup(sql));
  afterAll(async () => { await cleanup(sql); await sql.end(); });
  beforeEach(async () => {
    vi.stubEnv("TELEGRAM_BOT_TOKEN", "123:fake");
    vi.stubEnv("CHARGING_STARTS", "");
    tg = fakeTelegram();
    await cleanup(sql);
    await createUser(sql, "itest_host", { telegramId: 880001 });
    await createUser(sql, "itest_guest", { telegramId: 880002 });
    await createUser(sql, "itest_admin", { telegramId: 880009, isAdmin: true });
  });
  afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

  it("asks host and guest from the move-out day, and stops asking after 30 days", async () => {
    const { feedbackToGive } = await lib();
    const id = await stay();
    await stay(null); // nobody from SimbaCasa stayed: nothing to ask
    expect(await feedbackToGive("itest_host", dayAfter(-1))).toHaveLength(0);
    const host = await feedbackToGive("itest_host", END_MOMENT);
    const guest = await feedbackToGive("itest_guest", END_MOMENT);
    expect(host.map((s) => [s.id, s.asHost, s.other.id])).toEqual([[id, true, "itest_guest"]]);
    expect(guest.map((s) => [s.id, s.asHost, s.other.id])).toEqual([[id, false, "itest_host"]]);
    expect(await feedbackToGive("itest_host", dayAfter(29))).toHaveLength(1);
    expect(await feedbackToGive("itest_host", dayAfter(30))).toHaveLength(0);
    expect(await feedbackToGive("itest_admin", END_MOMENT)).toHaveLength(0);
  });

  it("takes one answer per person, editable for 7 days, never shown to the other side", async () => {
    const { saveFeedback, feedbackStay, feedbackToGive } = await lib();
    const id = await stay();
    expect(await saveFeedback(id, "itest_admin", "great", null, END_MOMENT)).toEqual({ ok: false, reason: "not_found" });
    expect(await saveFeedback(id, "itest_host", "great", null, dayAfter(-1))).toEqual({ ok: false, reason: "closed" });

    expect(await saveFeedback(id, "itest_host", "great", "Lovely guest", END_MOMENT)).toMatchObject({ ok: true });
    expect(await saveFeedback(id, "itest_host", "fine", "Left the window open", dayAfter(6))).toMatchObject({ ok: true });
    const rows = await sql`SELECT role, mood, note FROM stay_feedback WHERE stay_id = ${id}`;
    expect(rows).toEqual([{ role: "host", mood: "fine", note: "Left the window open" }]);
    expect(await saveFeedback(id, "itest_host", "great", null, dayAfter(8))).toEqual({ ok: false, reason: "closed" });

    // The host's answer is gone from their prompts; the guest still gets asked and sees nothing of it.
    expect(await feedbackToGive("itest_host", dayAfter(1))).toHaveLength(0);
    const forGuest = await feedbackStay(id, "itest_guest", dayAfter(1));
    expect(forGuest?.mine).toBeNull();
    expect(JSON.stringify(forGuest)).not.toMatch(/window|fine/);

    // The database holds the line too.
    await expect(sql`INSERT INTO stay_feedback (stay_id, author_id, role, mood)
      VALUES (${id}, 'itest_host', 'host', 'great')`).rejects.toThrow();
  });

  it("flags 'something wasn't right' for the team, tells admins privately, and can be handled", async () => {
    const { saveFeedback, openSupportCounts, markFeedbackHandled, feedbackForAdmin } = await lib();
    const { onStayFeedbackFlagged } = await import("@/lib/bot");
    const id = await stay();
    const saved = await saveFeedback(id, "itest_guest", "not_right", "The heating was off the whole week", END_MOMENT);
    expect(saved).toMatchObject({ ok: true, flagOpened: true });
    if (!saved.ok) throw new Error("not saved");
    await onStayFeedbackFlagged(saved.id);

    expect(dmsTo(880009)).toHaveLength(1);
    const text = String(dmsTo(880009)[0].params.text);
    expect(text).toMatch(/A member said something wasn't right about a stay/);
    expect(text).not.toMatch(/heating|Sunny room|itest_guest/); // what, where and who stay in HQ
    expect(dmsTo(880001)).toHaveLength(0); // never the host

    expect((await openSupportCounts()).stays).toBe(1);
    // Editing only the note keeps the flag as it is, and doesn't re-alert.
    expect(await saveFeedback(id, "itest_guest", "not_right", "Heating off", dayAfter(1))).toMatchObject({ flagOpened: false });
    expect(await markFeedbackHandled(saved.id, "itest_admin", dayAfter(2))).toBe("closed");
    expect(await markFeedbackHandled(saved.id, "itest_admin", dayAfter(2))).toBeNull();
    expect((await openSupportCounts()).stays).toBe(0);
    const [row] = await feedbackForAdmin();
    expect(row).toMatchObject({
      stayId: id, role: "guest", mood: "not_right", note: "Heating off", flagOpen: false,
      handledByName: "Test itest_admin", author: { id: "itest_guest" }, other: { id: "itest_host" },
    });
    // Still "not right" after handling: an edit doesn't reopen it.
    await saveFeedback(id, "itest_guest", "not_right", "Heating off, sorted now", dayAfter(3));
    expect((await openSupportCounts()).stays).toBe(0);
  });

  it("reminds each side once, the day after, even without a charging date", async () => {
    const { sendMemberNotices } = await import("@/lib/member-notices");
    const { saveFeedback } = await lib();
    const id = await stay();
    const old = await stay("itest_guest", END - 10); // ended too long ago for a reminder
    await saveFeedback(id, "itest_host", "great", null, END_MOMENT);

    await sendMemberNotices(END_MOMENT); // move-out day: not yet
    expect(tg.sends()).toHaveLength(0);
    await sendMemberNotices(dayAfter(1));
    expect(dmsTo(880001)).toHaveLength(0); // the host already answered
    expect(dmsTo(880002)).toHaveLength(1);
    expect(JSON.stringify(dmsTo(880002)[0].params.reply_markup)).toContain(`/stays/${id}/feedback`);
    expect(JSON.stringify(dmsTo(880002)[0].params.reply_markup)).not.toContain(`/stays/${old}/`);
    await sendMemberNotices(dayAfter(2));
    expect(tg.sends()).toHaveLength(1);
  });

  it("removes a member's feedback with their account", async () => {
    const { saveFeedback } = await lib();
    const id = await stay();
    await saveFeedback(id, "itest_host", "great", null, END_MOMENT);
    await saveFeedback(id, "itest_guest", "fine", "ok", END_MOMENT);
    await sql`DELETE FROM users WHERE id = 'itest_guest'`;
    expect(await sql`SELECT author_id FROM stay_feedback WHERE stay_id = ${id}`).toEqual([{ author_id: "itest_host" }]);
    await sql`DELETE FROM users WHERE id = 'itest_host'`;
    expect(await sql`SELECT 1 FROM stay_feedback WHERE stay_id = ${id}`).toHaveLength(0);
  });

  it("keeps a concern in HQ when either account is deleted", async () => {
    const { saveFeedback, feedbackForAdmin, openSupportCounts } = await lib();
    const { deleteAccount } = await import("@/lib/account-deletion");
    const id = await stay();
    await saveFeedback(id, "itest_guest", "not_right", "The door didn't lock", END_MOMENT, true);
    await saveFeedback(id, "itest_guest", "great", null, END_MOMENT);
    await saveFeedback(id, "itest_host", "not_right", "Left without paying", END_MOMENT, true);

    await deleteAccount("itest_host");
    expect((await openSupportCounts()).stays).toBe(2);
    const rows = await feedbackForAdmin();
    expect(rows).toHaveLength(2); // the ordinary "Great" went with the stay
    expect(rows.find((row) => row.role === "guest")).toMatchObject({
      note: "The door didn't lock", stayId: null, listingTitle: "Sunny room", startsOn: END - 14, endsOn: END, flagOpen: true,
      author: { id: "itest_guest" }, other: { id: null, name: "Test itest_host" },
    });
    // What the deleted member wrote stays too, without their name.
    expect(rows.find((row) => row.role === "host")).toMatchObject({
      note: "Left without paying", author: null, other: { id: "itest_guest" },
    });
    await deleteAccount("itest_guest");
    const last = await feedbackForAdmin();
    expect(last).toHaveLength(2);
    expect(last.every((row) => row.author === null)).toBe(true);
    expect(JSON.stringify(last.find((row) => row.role === "guest"))).not.toContain("itest_guest");
    expect(last.find((row) => row.role === "host")?.other).toEqual({ id: null, name: "Test itest_guest" });
    expect(await sql`SELECT 1 FROM stay_feedback WHERE kept_details ? 'aboutId'`).toHaveLength(0);
  });

  it("deletes a closed concern with either account", async () => {
    const { saveFeedback, markFeedbackHandled } = await lib();
    const { deleteAccount } = await import("@/lib/account-deletion");
    for (const [writer, leaver] of [["itest_guest", "itest_guest"], ["itest_guest", "itest_host"], ["itest_host", "itest_host"], ["itest_host", "itest_guest"]]) {
      await cleanup(sql);
      for (const [id, telegramId] of [["itest_host", 880001], ["itest_guest", 880002], ["itest_admin", 880009]] as const) await createUser(sql, id, { telegramId });
      const saved = await saveFeedback(await stay(), writer, "not_right", "Sorted out", END_MOMENT, true);
      if (!saved.ok) throw new Error("not saved");
      await markFeedbackHandled(saved.id, "itest_admin", dayAfter(1));
      await deleteAccount(leaver);
      expect(await sql`SELECT 1 FROM stay_feedback WHERE id = ${saved.id}`).toHaveLength(0);
    }
  });

  it("deletes a concern on closing when an account behind it is already gone", async () => {
    const { saveFeedback, markFeedbackHandled } = await lib();
    const { deleteAccount } = await import("@/lib/account-deletion");
    const saved = await saveFeedback(await stay(), "itest_guest", "not_right", "Still open", END_MOMENT, true);
    if (!saved.ok) throw new Error("not saved");
    await deleteAccount("itest_host");
    expect(await markFeedbackHandled(saved.id, "itest_admin")).toBe("deleted");
    expect(await sql`SELECT 1 FROM stay_feedback WHERE id = ${saved.id}`).toHaveLength(0);
  });

  it("keeps a concern for a legal claim until HQ lets it go, and brings it back on the review day", async () => {
    const { saveFeedback, markFeedbackHandled, holdConcern, releaseConcern, feedbackForAdmin } = await lib();
    const { deleteAccount } = await import("@/lib/account-deletion");
    const { concernsToReview } = await import("@/lib/data-retention");
    const saved = await saveFeedback(await stay(), "itest_host", "not_right", "Broke the window", END_MOMENT);
    if (!saved.ok) throw new Error("not saved");
    await markFeedbackHandled(saved.id, "itest_admin", dayAfter(1));
    expect(await holdConcern(saved.id, "itest_admin", "Claim for the window", "2027-06-01")).toBe(true);
    // The person who wrote it can't change evidence we keep.
    expect(await saveFeedback((await sql`SELECT stay_id FROM stay_feedback WHERE id = ${saved.id}`)[0].stay_id, "itest_host", "great", null, dayAfter(2)))
      .toEqual({ ok: false, reason: "closed" });
    await deleteAccount("itest_guest");
    await deleteAccount("itest_host");
    const [early] = await feedbackForAdmin(200, at("2027-05-31T12:00:00+02:00"));
    expect(early).toMatchObject({ note: "Broke the window", author: null, other: { id: null, name: "Test itest_guest" }, listingTitle: "Sunny room",
      flagOpen: false, accountGone: true, hold: { reason: "Claim for the window", until: "2027-06-01", due: false } });
    expect(await concernsToReview(at("2027-05-31T12:00:00+02:00"))).toHaveLength(0);
    expect((await feedbackForAdmin(200, at("2027-06-01T12:00:00+02:00")))[0].hold?.due).toBe(true);
    expect(await concernsToReview(at("2027-06-01T12:00:00+02:00"))).toMatchObject([{ id: saved.id, hold: true }]);
    expect(await releaseConcern(saved.id)).toBe("deleted");
    expect(await releaseConcern(saved.id)).toBeNull();
  });

  it("deletes closed concerns after six months, never open or held ones, and reminds HQ of old open ones", async () => {
    const { saveFeedback, markFeedbackHandled, holdConcern, releaseConcern } = await lib();
    const { concernsToReview, runDataRetention } = await import("@/lib/data-retention");
    vi.stubEnv("DATA_RETENTION_MODE", "delete");
    const id = await stay();
    const save = async (note: string) => {
      const saved = await saveFeedback(id, "itest_guest", "not_right", note, END_MOMENT, true);
      if (!saved.ok) throw new Error("not saved");
      return saved.id;
    };
    const [open, closed, held] = [await save("Open"), await save("Closed"), await save("Held")];
    await markFeedbackHandled(closed, "itest_admin", at("2027-04-10T12:00:00+02:00"));
    await holdConcern(held, "itest_admin", "A claim", "2027-12-01", at("2027-04-10T12:00:00+02:00"));
    const left = async () => (await sql`SELECT id FROM stay_feedback WHERE stay_id = ${id} ORDER BY id`).map(row => row.id);
    expect(await concernsToReview(at("2027-05-31T12:00:00+02:00"))).toHaveLength(0);
    expect(await concernsToReview(at("2027-06-02T12:00:00+02:00"))).toMatchObject([{ id: open, hold: false }]);
    await runDataRetention(at("2027-10-09T12:00:00+02:00"));
    expect(await left()).toEqual([open, closed, held]);
    await runDataRetention(at("2027-10-11T12:00:00+02:00"));
    expect(await left()).toEqual([open, held]);
    expect(await releaseConcern(held)).toBe("closed");
    await runDataRetention(at("2027-10-11T12:00:00+02:00"));
    expect(await left()).toEqual([open]);
  });

  it("keeps the name when the guest a concern is about deletes their account", async () => {
    const { saveFeedback, feedbackForAdmin } = await lib();
    const { deleteAccount } = await import("@/lib/account-deletion");
    const id = await stay();
    await saveFeedback(id, "itest_host", "not_right", "Broke the window", END_MOMENT, true);
    await deleteAccount("itest_guest");
    expect(await feedbackForAdmin()).toMatchObject([{ stayId: id, author: { id: "itest_host" }, other: { id: null, name: "Test itest_guest" } }]);
  });

  it("keeps every concern, even weeks later, and flags each one", async () => {
    const { saveFeedback, feedbackStay, openSupportCounts } = await lib();
    const id = await stay();
    expect(await saveFeedback(id, "itest_guest", "not_right", "First", END_MOMENT, true)).toMatchObject({ flagOpened: true });
    expect(await saveFeedback(id, "itest_guest", "not_right", "First", END_MOMENT, true)).toMatchObject({ flagOpened: false });
    expect(await saveFeedback(id, "itest_guest", "not_right", "Second", dayAfter(60), true)).toMatchObject({ flagOpened: true });
    expect((await openSupportCounts()).stays).toBe(2);
    expect((await feedbackStay(id, "itest_guest", dayAfter(60), true))?.earlier.map((row) => row.note)).toEqual(["First", "Second"]);
    expect((await feedbackStay(id, "itest_host", dayAfter(60), true))?.earlier).toEqual([]);
  });
});
