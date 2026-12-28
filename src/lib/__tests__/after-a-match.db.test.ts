/**
 * What happens once a stay is recorded, through the real routes with a fake Telegram: who hears about what,
 * cancelling, new dates, "this didn't happen" and putting dates back online.
 */
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, createListing, createUser, hasTestDatabase, testSql } from "@/test/db-fixtures";
import { fakeTelegram } from "@/test/telegram-mock";
import { fromDayNumber, todayInBerlin } from "@/lib/dates";

let currentUserId = "";
let background: Promise<unknown>[] = [];
vi.mock("next/server", () => ({ after: (run: () => unknown) => { background.push(Promise.resolve().then(run)); } }));
vi.mock("@/lib/hq-session", () => ({ requireHqWrite: async () => ({ id: "itest_hq", role: "owner", lane: "local" }) }));
vi.mock("@/lib/session", async original => {
  const user = async () => {
    const { getDb } = await import("@/db");
    const { users } = await import("@/db/schema");
    const { eq } = await import("drizzle-orm");
    const [row] = await getDb().select().from(users).where(eq(users.id, currentUserId));
    return row;
  };
  return { ...await original<typeof import("@/lib/session")>(), requireApprovedMember: user };
});

describe.skipIf(!hasTestDatabase)("after a match (database, fake Telegram)", () => {
  const sql = hasTestDatabase ? testSql() : null!;
  const today = todayInBerlin();
  const [host, guest, other] = ["itest_match_host", "itest_match_guest", "itest_match_other"];
  let tg: ReturnType<typeof fakeTelegram>;
  let listing: number;
  const messagesTo = (id: number) => tg.sends().filter(call => call.params.chat_id === id).map(call => String(call.params.text));

  async function settled(response: Response) {
    while (background.length) await Promise.all(background.splice(0));
    return response;
  }
  async function record(body: object, id = listing) {
    currentUserId = host;
    const { PATCH } = await import("@/app/api/listings/[id]/route");
    return settled(await PATCH(new Request("http://localhost/api", { method: "PATCH", body: JSON.stringify({ status: "taken", ...body }) }),
      { params: Promise.resolve({ id: String(id) }) }));
  }
  const recordDates = (from: number, to: number, id = guest) => record({ guest: { kind: "member", id }, coverage: "partial",
    startsOn: fromDayNumber(today + from), endsOn: fromDayNumber(today + to) });
  const entire = (blocks: number[][], who: object = { kind: "member", id: guest }) => record({ guest: who, coverage: "full",
    openBlocks: blocks.map(([from, to]) => ({ startDay: today + from, endDay: today + to })) });
  async function change(who: string, body: object, arrangement?: string) {
    currentUserId = who;
    const { PATCH } = await import("@/app/api/experiences/[id]/route");
    return settled(await PATCH(new Request("http://localhost/api", { method: "PATCH", body: JSON.stringify(body) }),
      { params: Promise.resolve({ id: arrangement ?? (await latest()).arrangement_id }) }));
  }
  const latest = async () => (await sql`SELECT * FROM stays ORDER BY id DESC LIMIT 1`)[0];
  const post = async () => (await sql`SELECT status,paused_reason FROM listings WHERE id=${listing}`)[0];
  const open = async () => (await sql`SELECT start_day,end_day FROM availability_blocks WHERE listing_id=${listing} ORDER BY start_day`)
    .map(row => [row.start_day - today, row.end_day - today]);
  const review = { answers: ["yes", "yes", "yes", "yes"] as ("yes" | "partly" | "no")[], recommendation: "no" as const, body: "Not again." };

  beforeAll(() => cleanup(sql));
  afterAll(async () => { await cleanup(sql); await sql.end(); });
  beforeEach(async () => {
    vi.stubEnv("TELEGRAM_BOT_TOKEN", "123:fake");
    tg = fakeTelegram();
    await cleanup(sql);
    await createUser(sql, host, { telegramId: 881001 });
    await createUser(sql, guest, { telegramId: 881002 });
    await createUser(sql, other, { telegramId: 881003 });
    listing = await createListing(sql, host, "published");
  });
  afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

  it("tells the guest which home and dates were recorded and offers a way out", async () => {
    expect((await recordDates(12, 20)).status).toBe(200);
    const [call] = tg.sends().filter(({ params }) => params.chat_id === 881002);
    expect(call.params.text).toContain("Test recorded your stay: “Test room”, ");
    const { arrangement_id } = await latest();
    expect(JSON.stringify(call.params.reply_markup)).toContain(`/experiences/${arrangement_id}?wrong=1`);
  });

  it("tells the other person about a cancellation once and lets the host put the dates back", async () => {
    await entire([[10, 40]]);
    expect(await post()).toMatchObject({ status: "taken" });
    const { id } = await latest();
    expect((await change(host, { action: "put-back" })).status).toBe(409); // still in use
    tg.calls.length = 0;
    expect((await change(guest, { action: "cancel", period: id })).status).toBe(204);
    expect((await change(host, { action: "cancel", period: id })).status).toBe(204);
    expect(messagesTo(881001)).toEqual([expect.stringContaining("Test cancelled the stay: “Test room”")]);
    expect(messagesTo(881001)[0]).toContain("put these dates back online");
    expect(messagesTo(881002)).toEqual([]);

    expect((await change(guest, { action: "put-back" })).status).toBe(409); // not the guest's home
    const back = await change(host, { action: "put-back" });
    expect([back.status, await back.json()]).toEqual([200, { status: "online" }]);
    expect(await post()).toEqual({ status: "published", paused_reason: null });
    expect(await open()).toEqual([[10, 40]]);
    expect((await change(host, { action: "put-back" })).status).toBe(409); // only once
    expect((await recordDates(12, 20, other)).status).toBe(200);
  });

  it("emails about a cancellation when Telegram can't reach the person", async () => {
    await recordDates(12, 20);
    await sql`UPDATE users SET bot_dm_status='blocked', account_email='match@test.invalid', account_email_verified_at=now() WHERE id=${host}`;
    const send = vi.fn(async (..._: unknown[]) => true);
    vi.doMock("@/lib/billing-email", async original => ({ ...await original<object>(), sendAccountEmail: send }));
    vi.resetModules();
    try {
      await change(guest, { action: "cancel", period: (await latest()).id });
      expect(send).toHaveBeenCalledTimes(1);
      expect(send.mock.calls[0].slice(1, 3)).toEqual(["match@test.invalid", "A stay was cancelled"]);
      expect(send.mock.calls[0][3]).toContain("Test cancelled the stay: “Test room”");
    } finally { vi.doUnmock("@/lib/billing-email"); vi.resetModules(); }
  });

  it("retries news from the last week without repeating what arrived", async () => {
    tg.script(call => call.method === "sendMessage" && call.params.chat_id === 881002
      ? { ok: false, description: "Too Many Requests", error_code: 429, parameters: { retry_after: 60 } } : undefined);
    await recordDates(12, 20);
    tg.script(() => undefined);
    tg.calls.length = 0;
    const { retryStayNews } = await import("@/lib/stay-news");
    await retryStayNews();
    await retryStayNews();
    expect(messagesTo(881002)).toHaveLength(1);
  });

  it("never gives back nights another guest has, and respects a hidden post and the two-post limit", async () => {
    await recordDates(12, 20);
    const first = await latest();
    await change(host, { action: "cancel", period: first.id });
    await sql`INSERT INTO stays (listing_id,listing_title,host_id,guest_id,starts_on,ends_on,arrangement_id)
      VALUES (${listing},'Test room',${host},${other},${today + 15},${today + 18},gen_random_uuid())`;
    await sql`UPDATE listings SET status='hidden' WHERE id=${listing}`;
    expect((await change(host, { action: "put-back" }, first.arrangement_id)).status).toBe(403);
    await sql`UPDATE listings SET status='taken' WHERE id=${listing}`;
    for (const city of ["Rome", "Lisbon"]) await sql`UPDATE listings SET city=${city} WHERE id=${await createListing(sql, host, "published")}`;
    expect((await change(host, { action: "put-back" }, first.arrangement_id)).status).toBe(409);
    expect(await open()).toEqual([[10, 12], [20, 40]]);
    await sql`UPDATE listings SET status='published' WHERE id=${listing}`;
    expect((await change(host, { action: "put-back" }, first.arrangement_id)).status).toBe(200);
    expect(await open()).toEqual([[10, 15], [18, 40]]);
  });

  it("asks for a new price unless the whole offer is back", async () => {
    await sql`UPDATE listings SET fixed_stay_cents=90000,fixed_stay_start_day=${today + 10},fixed_stay_end_day=${today + 40},price_night_cents=NULL,
      fixed_stay_price=${sql.json({ cents: 90000, startDay: today + 10, endDay: today + 40 })} WHERE id=${listing}`;
    await entire([[10, 40]]);
    await change(host, { action: "cancel", period: (await latest()).id });
    expect(await (await change(host, { action: "put-back" })).json()).toEqual({ status: "online" });
    await entire([[10, 40]]);
    const { id } = await latest();
    await change(guest, { action: "dates", period: id, startsOn: fromDayNumber(today + 10), endsOn: fromDayNumber(today + 20) });
    expect(await (await change(host, { action: "put-back" })).json()).toEqual({ status: "price" });
    expect(await post()).toEqual({ status: "paused", paused_reason: "pricing_review" });
    expect(await open()).toEqual([[20, 40]]);
    await change(guest, { action: "cancel", period: id });
    expect(await (await change(host, { action: "put-back" })).json()).toEqual({ status: "online" });
    expect(await post()).toEqual({ status: "published", paused_reason: null });
  });

  it("starts an entire period that is already running today, and it can still be cancelled", async () => {
    await sql`UPDATE availability_blocks SET start_day=${today - 3} WHERE listing_id=${listing}`;
    expect((await entire([[-3, 40]])).status).toBe(200);
    const stay = await latest();
    expect([stay.starts_on, stay.ends_on]).toEqual([today, today + 40]);
    expect((await change(host, { action: "cancel", period: stay.id })).status).toBe(204);
    await change(host, { action: "put-back" });
    expect(await open()).toEqual([[0, 40]]);
  });

  it("lets either of them shorten a running stay, tells the other and frees the rest", async () => {
    await entire([[10, 40]]);
    const { id } = await latest();
    await sql`UPDATE stays SET starts_on=${today - 5} WHERE id=${id}`;
    const dates = (from: number, to: number) => ({ action: "dates", period: id, startsOn: fromDayNumber(today + from), endsOn: fromDayNumber(today + to) });
    expect((await change(guest, dates(-5, 41))).status).toBe(400); // longer
    expect((await change(guest, dates(-5, -1))).status).toBe(400); // over before today
    expect((await change(other, dates(-5, 2))).status).toBe(409);
    tg.calls.length = 0;
    expect((await change(guest, dates(-5, 15))).status).toBe(204);
    expect(messagesTo(881001)).toEqual([expect.stringContaining("Test changed the dates.")]);
    expect((await change(host, { action: "put-back" })).status).toBe(200);
    expect(await open()).toEqual([[15, 40]]);
    expect((await change(host, dates(-5, 0))).status).toBe(204); // it ends today
    const { experienceForParticipant } = await import("@/lib/home-sharing-experiences");
    expect((await experienceForParticipant((await latest()).arrangement_id, guest))?.window?.open).toBe(true);
    expect((await change(host, { action: "cancel", period: id })).status).toBe(409);
  });

  it("records who rents an open-ended home, with the move-out day whenever it's known", async () => {
    await sql`DELETE FROM availability_blocks WHERE listing_id=${listing}`;
    await sql`UPDATE listings SET open_ended_start_day=${today} WHERE id=${listing}`;
    expect((await record({ guest: { kind: "member", id: guest }, startsOn: fromDayNumber(today), endsOn: null })).status).toBe(200);
    const stay = await latest();
    expect([stay.starts_on, stay.ends_on]).toEqual([today, null]);
    expect(await post()).toMatchObject({ status: "taken" });
    expect(messagesTo(881002)[0]).toContain("“Test room”, from ");
    expect((await change(guest, { action: "dates", period: stay.id, startsOn: fromDayNumber(today), endsOn: fromDayNumber(today + 9) })).status).toBe(204);
    expect((await latest()).ends_on).toBe(today + 9);
    expect((await sql`SELECT open_ended_start_day FROM listings WHERE id=${listing}`)[0].open_ended_start_day).toBe(today);
  });

  it("asks for a move-out day when the home isn't open-ended", async () => {
    expect((await record({ guest: { kind: "member", id: guest }, startsOn: fromDayNumber(today + 12), endsOn: null })).status).toBe(400);
  });

  it("lets a wrongly named guest say so: the stay goes, the host hears it and can name someone else", async () => {
    await entire([[10, 40]]);
    const wrong = await latest();
    await sql`UPDATE stays SET starts_on=${today - 1} WHERE id=${wrong.id}`; // it has started
    tg.calls.length = 0;
    expect((await change(guest, { action: "deny" })).status).toBe(204);
    expect(messagesTo(881001)).toEqual([expect.stringContaining("Did this stay happen?")]);
    expect((await change(host, { action: "put-back" })).status).toBe(200);
    expect((await recordDates(12, 20, other)).status).toBe(200);
    expect((await latest()).guest_id).toBe(other);
  });

  it("cancels a wrong stay that hasn't started and says so once", async () => {
    await recordDates(12, 20);
    tg.calls.length = 0;
    await change(guest, { action: "deny" });
    expect((await latest()).cancelled_by).toBe("guest");
    expect(messagesTo(881001)).toEqual([expect.stringContaining("Test cancelled the stay")]);
  });

  it("saves “No, it didn’t”: no count, no reminder and no review, until it's taken back", async () => {
    await recordDates(12, 20);
    const { arrangement_id: id } = await latest();
    await sql`UPDATE stays SET starts_on=${today - 8},ends_on=${today - 1} WHERE arrangement_id=${id}`;
    const lib = await import("@/lib/home-sharing-experiences");
    expect(await lib.completedExperienceCount(guest)).toBe(1);
    await change(guest, { action: "deny" });
    expect([await lib.completedExperienceCount(guest), await lib.completedExperienceCount(host)]).toEqual([0, 0]);
    expect((await lib.experienceNotices(today, 50)).filter(row => row.id === id)).toEqual([]);
    expect((await lib.experienceForParticipant(id, guest))?.denied).toEqual({ mine: true, other: false });
    await change(guest, { action: "undo-deny" });
    expect(await lib.completedExperienceCount(guest)).toBe(1);
    expect((await lib.experienceNotices(today, 50)).filter(row => row.id === id)).toHaveLength(2);
  });

  it("doesn't let one side veto an honest review: HQ can count the stay", async () => {
    await recordDates(12, 20);
    const { arrangement_id: id } = await latest();
    await sql`UPDATE stays SET starts_on=${today - 20},ends_on=${today - 1} WHERE arrangement_id=${id}`;
    const lib = await import("@/lib/home-sharing-experiences");
    await change(guest, { action: "deny" });
    expect(await lib.submitExperience(id, host, review)).toBe("waiting");
    expect((await change(host, { action: "deny" })).status).toBe(409); // they reviewed it
    await sql`UPDATE stays SET ends_on=${today - 14} WHERE arrangement_id=${id}`;
    expect(await lib.publishedExperiences(guest)).toEqual([]);
    expect(await lib.disputedStayCount()).toBe(1);
    const { POST } = await import("@/app/api/admin/experiences/route");
    const form = new FormData();
    for (const [key, value] of Object.entries({ action: "stay-counts", arrangement: id, reason: "Both messages checked" })) form.set(key, value);
    await sql`INSERT INTO hq_accounts (user_id,role) VALUES (${other},'owner') ON CONFLICT DO NOTHING`.catch(() => {});
    expect((await POST(new Request("http://localhost/api", { method: "POST", body: form }))).status).toBe(303);
    expect((await lib.publishedExperiences(guest)).map(row => row.body)).toEqual(["Not again."]);
    expect(await lib.disputedStayCount()).toBe(0);
    expect((await change(guest, { action: "deny" })).status).toBe(409);
  });

  it("lets HQ close a disagreement when the stay didn't take place", async () => {
    await recordDates(12, 20);
    const { arrangement_id: id } = await latest();
    await sql`UPDATE stays SET starts_on=${today - 20},ends_on=${today - 1} WHERE arrangement_id=${id}`;
    const lib = await import("@/lib/home-sharing-experiences");
    await change(guest, { action: "deny" });
    expect(await lib.submitExperience(id, host, review)).toBe("waiting");
    expect(await lib.disputedStayCount()).toBe(1);
    const { POST } = await import("@/app/api/admin/experiences/route");
    const form = new FormData();
    for (const [key, value] of Object.entries({ action: "stay-not-counted", arrangement: id, reason: "Both say so" })) form.set(key, value);
    expect((await POST(new Request("http://localhost/api", { method: "POST", body: form }))).status).toBe(303);
    expect(await lib.disputedStayCount()).toBe(0);
    expect(await lib.completedExperienceCount(guest)).toBe(0);
    await sql`UPDATE stays SET ends_on=${today - 14} WHERE arrangement_id=${id}`;
    expect(await lib.publishedExperiences(guest)).toEqual([]);
  });

  it("keeps the stay page when the other member is suspended, without their name", async () => {
    await recordDates(12, 20);
    const { id, arrangement_id } = await latest();
    await sql`UPDATE users SET is_banned=true WHERE id=${guest}`;
    const { experienceForParticipant } = await import("@/lib/home-sharing-experiences");
    const page = await experienceForParticipant(arrangement_id, host);
    expect(page).toMatchObject({ available: false, other: { name: "A SimbaCasa member", image: null } });
    expect(await experienceForParticipant(arrangement_id, guest)).toBeNull();
    tg.calls.length = 0;
    expect((await change(host, { action: "cancel", period: id })).status).toBe(204);
    expect(tg.sends()).toEqual([]);
  });

  it("lets a host cancel a stay with someone outside SimbaCasa too", async () => {
    await entire([[10, 40]], { kind: "outside" });
    const { listMemberArrangements } = await import("@/lib/home-sharing-experiences");
    expect(await listMemberArrangements(host, true)).toMatchObject([{ outside: true, dates_free: false }]);
    expect((await change(host, { action: "cancel", period: (await latest()).id })).status).toBe(204);
    expect(await listMemberArrangements(host, true)).toMatchObject([{ outside: true, dates_free: true }]);
    expect((await change(host, { action: "put-back" })).status).toBe(200);
    expect(await listMemberArrangements(host, true)).toMatchObject([{ dates_free: false }]);
  });
});
