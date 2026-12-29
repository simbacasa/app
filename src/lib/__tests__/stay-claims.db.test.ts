/** A guest names the home, the host or our team confirms it, and "Did you find someone?" once the dates have passed. */
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, createListing, createRequest, createUser, hasTestDatabase, testSql } from "@/test/db-fixtures";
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
    return (await getDb().select().from(users).where(eq(users.id, currentUserId)))[0];
  };
  return { ...await original<typeof import("@/lib/session")>(), requireApprovedMember: user, requireActivatedMember: user };
});

describe.skipIf(!hasTestDatabase)("stays a guest tells us about (database, fake Telegram)", () => {
  const sql = hasTestDatabase ? testSql() : null!;
  const today = todayInBerlin();
  const [host, guest, other] = ["itest_claim_host", "itest_claim_guest", "itest_claim_other"];
  let tg: ReturnType<typeof fakeTelegram>;
  let listing: number;
  const day = (offset: number) => fromDayNumber(today + offset);
  const messagesTo = (id: number) => tg.sends().filter(call => call.params.chat_id === id).map(call => String(call.params.text));
  const json = (method: string, body: object) => new Request("http://localhost/api", { method, body: JSON.stringify(body) });
  const at = (id: string | number) => ({ params: Promise.resolve({ id: String(id) }) });

  async function settled(response: Response) {
    while (background.length) await Promise.all(background.splice(0));
    return response;
  }
  async function claim(from = 12, to = 20, who = guest) {
    currentUserId = who;
    const { POST } = await import("@/app/api/stay-claims/route");
    const response = await settled(await POST(json("POST", { listing, startsOn: day(from), endsOn: day(to) })));
    return { status: response.status, ...(await response.json()) as { claim: { kind: string; id: string; arrangement?: string } } };
  }
  async function answer(who: string, id: string, body: object) {
    currentUserId = who;
    const { PATCH } = await import("@/app/api/stay-claims/[id]/route");
    return settled(await PATCH(json("PATCH", body), at(id)));
  }
  async function hq(id: string, action: string) {
    const form = new FormData();
    for (const [name, value] of Object.entries({ id, action, reason: "Asked both" })) form.set(name, value);
    const { POST } = await import("@/app/api/admin/stay-claims/route");
    return settled(await POST(new Request("http://localhost/api", { method: "POST", body: form })));
  }
  async function found(who: string, id: string, body: object) {
    currentUserId = who;
    const { POST } = await import("@/app/api/found/[id]/route");
    return settled(await POST(json("POST", body), at(id)));
  }
  const stays = () => sql`SELECT * FROM stays WHERE host_id=${host} ORDER BY id`;
  const open = async () => (await sql`SELECT start_day,end_day FROM availability_blocks WHERE listing_id=${listing} ORDER BY start_day`)
    .map(row => [row.start_day - today, row.end_day - today]);
  const postStatus = async () => (await sql`SELECT status FROM listings WHERE id=${listing}`)[0].status;

  beforeAll(() => cleanup(sql));
  afterAll(async () => { await cleanup(sql); await sql.end(); });
  beforeEach(async () => {
    vi.stubEnv("TELEGRAM_BOT_TOKEN", "123:fake");
    tg = fakeTelegram();
    await cleanup(sql);
    await createUser(sql, host, { telegramId: 882001 });
    await createUser(sql, guest, { telegramId: 882002 });
    await createUser(sql, other, { telegramId: 882003, isAdmin: true });
    listing = await createListing(sql, host, "published");
  });
  afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

  it("doesn't count until the host says yes, then takes the dates offline and tells the guest once", async () => {
    const { claim: { id, kind } } = await claim();
    expect(kind).toBe("asked");
    expect(messagesTo(882001)).toEqual([expect.stringContaining("told us they found a home with you: “Test room”")]);
    expect(await stays()).toHaveLength(0);
    expect(await open()).toEqual([[10, 40]]);
    // Saying it again doesn't write to the host again.
    expect((await claim(13, 19)).claim).toMatchObject({ kind: "waiting", id });
    expect(messagesTo(882001)).toHaveLength(1);

    expect((await answer(other, id, { action: "confirm" })).status).toBe(404);
    expect((await answer(guest, id, { action: "confirm" })).status).toBe(404);
    expect((await answer(host, id, { action: "confirm" })).status).toBe(200);
    expect(await stays()).toMatchObject([{ guest_id: guest, listing_id: listing, starts_on: today + 12, ends_on: today + 20, denied: false }]);
    expect(await open()).toEqual([[10, 12], [20, 40]]);
    const { retryClaimNews } = await import("@/lib/stay-claim-news");
    const { retryStayNews } = await import("@/lib/stay-news");
    await retryClaimNews();
    await retryStayNews();
    expect(messagesTo(882002)).toEqual([expect.stringContaining("confirmed your stay")]);
    // The nights can go back online like those of any other stay.
    expect(await sql`SELECT start_day,end_day FROM stay_offer_nights`).toMatchObject([{ start_day: today + 12, end_day: today + 20 }]);
  });

  it("lets the host put the dates right, and refuses dates someone else already has", async () => {
    const first = (await claim(12, 20)).claim.id;
    expect((await answer(host, first, { action: "confirm", startsOn: day(14), endsOn: day(22) })).status).toBe(200);
    expect(await stays()).toMatchObject([{ starts_on: today + 14, ends_on: today + 22 }]);
    const second = (await claim(20, 25, other)).claim.id;
    const refused = await answer(host, second, { action: "confirm" });
    expect(refused.status).toBe(409);
    expect((await refused.json()).error).toContain("overlap");
    expect(await stays()).toHaveLength(1);
  });

  it("records a stay that is over without touching the open dates", async () => {
    const { id } = (await claim(-10, -2)).claim;
    await answer(host, id, { action: "confirm" });
    expect(await stays()).toHaveLength(1);
    expect(await open()).toEqual([[10, 40]]);
    expect(await postStatus()).toBe("published");
    const { experienceForParticipant } = await import("@/lib/home-sharing-experiences");
    expect((await experienceForParticipant((await stays())[0].arrangement_id, guest))?.window?.open).toBe(true);
  });

  it("settles the guest's request when the host records the same stay in the usual way", async () => {
    const { id } = (await claim()).claim;
    currentUserId = host;
    const { PATCH } = await import("@/app/api/listings/[id]/route");
    const response = await settled(await PATCH(json("PATCH", { status: "taken", coverage: "partial", guest: { kind: "member", id: guest }, startsOn: day(12), endsOn: day(20) }), at(listing)));
    expect(response.status).toBe(200);
    const [stay] = await stays();
    expect((await sql`SELECT answer,arrangement_id FROM stay_claims WHERE id=${id}`)[0]).toEqual({ answer: "confirmed", arrangement_id: stay.arrangement_id });
    expect((await claim()).claim).toMatchObject({ kind: "recorded", arrangement: stay.arrangement_id });
    expect(await stays()).toHaveLength(1);
  });

  it("offers our team after a no, or after three days without an answer", async () => {
    const { id } = (await claim()).claim;
    expect((await answer(guest, id, { action: "ask-team" })).status).toBe(409);
    expect((await hq(id, "confirm")).status).toBe(409); // nobody asked us
    await sql`UPDATE stay_claims SET created_at=now()-interval '73 hours' WHERE id=${id}`;
    const { retryClaimNews } = await import("@/lib/stay-claim-news");
    await retryClaimNews();
    await retryClaimNews();
    expect(messagesTo(882002)).toEqual([expect.stringContaining("hasn’t confirmed your stay yet")]);
    expect((await answer(host, id, { action: "decline" })).status).toBe(204);
    expect(messagesTo(882002)[1]).toContain("told us this one isn’t right");
    expect((await answer(guest, id, { action: "ask-team", note: "We agreed on Telegram." })).status).toBe(204);
    expect(messagesTo(882003)[0]).toContain("A guest asked us to look at a stay");
    const { claimsForTeam } = await import("@/lib/stay-claims");
    expect(await claimsForTeam()).toMatchObject([{ id, declined: true, note: "We agreed on Telegram.", contacted: false }]);

    expect((await hq(id, "confirm")).status).toBe(303);
    const [stay] = await stays();
    expect(stay).toMatchObject({ guest_id: guest, denied: false });
    expect(stay.hq_confirmed_at).not.toBeNull();
    expect(messagesTo(882001).at(-1)).toContain("asked our team to have a look");
    expect(messagesTo(882002).at(-1)).toContain("Our team had a look and recorded your stay");
    expect(await claimsForTeam()).toEqual([]);
  });

  it("ends when our team can't confirm it, and the host isn't asked again", async () => {
    const { id } = (await claim()).claim;
    await answer(host, id, { action: "decline" });
    await answer(guest, id, { action: "ask-team" });
    expect((await hq(id, "close")).status).toBe(303);
    expect(messagesTo(882002).at(-1)).toContain("couldn’t confirm it");
    expect((await answer(host, id, { action: "confirm" })).status).toBe(409);
    expect((await claim()).claim).toMatchObject({ kind: "waiting", id });
    expect(messagesTo(882001)).toHaveLength(1);
    expect(await stays()).toHaveLength(0);
  });

  it("lets the guest take it back", async () => {
    const { id } = (await claim()).claim;
    expect((await answer(host, id, { action: "withdraw" })).status).toBe(409);
    expect((await answer(guest, id, { action: "withdraw" })).status).toBe(204);
    expect((await answer(host, id, { action: "confirm" })).status).toBe(404);
  });

  it("messages the host once, however often the guest takes it back and asks again", async () => {
    const ask = async (from: number, to: number) => (await claim(from, to)).claim.id;
    let id = await ask(12, 20);
    for (const [from, to] of [[12, 20], [12, 21], [13, 21]]) {
      expect((await answer(guest, id, { action: "withdraw" })).status).toBe(204);
      id = await ask(from, to);
    }
    // Without taking anything back, and after a no.
    await ask(25, 28);
    await answer(host, id, { action: "decline" });
    await answer(guest, id, { action: "withdraw" });
    id = await ask(13, 21);
    const { retryClaimNews } = await import("@/lib/stay-claim-news");
    await retryClaimNews();
    expect(messagesTo(882001)).toHaveLength(1);
    // My Posts has the corrected question, somebody else's stay is news, and so is the next one after a yes.
    const { openClaims } = await import("@/lib/stay-claims");
    expect((await openClaims(host)).map(open => open.periods[0].startDay - today).sort((a, b) => a - b)).toEqual([13, 25]);
    await claim(30, 33, other);
    expect(messagesTo(882001)).toHaveLength(2);
    expect((await answer(host, id, { action: "confirm" })).status).toBe(200);
    await ask(34, 36);
    expect(messagesTo(882001)).toHaveLength(3);
  });

  async function claimAll(...periods: [number, number][]) {
    currentUserId = guest;
    const { POST } = await import("@/app/api/stay-claims/route");
    const response = await settled(await POST(json("POST", { listing, periods: periods.map(([from, to]) => ({ startsOn: day(from), endsOn: day(to) })) })));
    return { status: response.status, ...(await response.json()) as { claim: { kind: string; id: string } } };
  }

  it("confirms a stay in several parts at once, as one stay with one review", async () => {
    expect((await claimAll([12, 16], [14, 20])).status).toBe(400);
    expect((await claimAll()).status).toBe(400);
    const { claim: { id } } = await claimAll([25, 30], [12, 16]);
    expect(messagesTo(882001)).toHaveLength(1);
    // The host puts one part right.
    const periods = [{ startsOn: day(12), endsOn: day(15) }, { startsOn: day(25), endsOn: day(30) }];
    expect((await answer(host, id, { action: "confirm", periods: [periods[0], periods[0]] })).status).toBe(400);
    expect((await answer(host, id, { action: "confirm", periods })).status).toBe(200);
    const recorded = await stays();
    expect(recorded).toMatchObject([{ starts_on: today + 12, ends_on: today + 15 }, { starts_on: today + 25, ends_on: today + 30 }]);
    expect(recorded[0].arrangement_id).toBe(recorded[1].arrangement_id);
    expect(await open()).toEqual([[10, 12], [15, 25], [30, 40]]);
    expect(messagesTo(882002)).toHaveLength(1);
    // Reviews open after the last part, not after the first.
    const { experienceNotices } = await import("@/lib/home-sharing-experiences");
    const due = async (offset: number) => (await experienceNotices(today + offset, 100)).filter(notice => notice.id === recorded[0].arrangement_id);
    expect(await due(16)).toHaveLength(0);
    expect((await due(30)).map(notice => notice.user_id).sort()).toEqual([guest, host]);
  });

  it("asks only about new dates, and keeps the other parts open when the host records one", async () => {
    const first = (await claimAll([12, 16])).claim;
    const second = (await claimAll([12, 16], [20, 24], [30, 34])).claim;
    expect(second.kind).toBe("asked");
    expect(second.id).not.toBe(first.id);
    const { recordStay } = await import("@/lib/stays");
    await recordStay(listing, host, { kind: "member", id: guest }, today + 24, undefined, today + 20);
    expect(await sql`SELECT answer,periods FROM stay_claims WHERE id=${second.id}`)
      .toMatchObject([{ answer: null, periods: [{ startDay: today + 30, endDay: today + 34 }] }]);
    expect((await answer(host, second.id, { action: "confirm" })).status).toBe(200);
    expect(await stays()).toHaveLength(2);
  });

  it("refuses your own home, a hidden one and a suspended host, and finds homes by name or contact", async () => {
    expect((await claim(12, 20, host)).status).toBe(400);
    const { homesForGuest, openClaims } = await import("@/lib/stay-claims");
    expect(await homesForGuest(guest)).toEqual([]);
    expect(await homesForGuest(guest, "@itest_claim_host")).toMatchObject([{ id: String(listing), name: "Test room", image: null, host: { id: host } }]);
    await sql`INSERT INTO listing_photos (listing_id,r2_key,sort_order,created_at) VALUES (${listing},'samples/homes/studio-main.jpg',0,0)`;
    const photo = async () => (await homesForGuest(guest, "@itest_claim_host"))[0].image;
    expect(await photo()).toBeTruthy();
    // Offline homes show their photo only to a guest who was in touch.
    await sql`UPDATE listings SET status='taken' WHERE id=${listing}`;
    expect(await photo()).toBeNull();
    await sql`INSERT INTO contact_reveals (viewer_id,listing_id,revealed_at) VALUES (${guest},${listing},${Date.now()})`;
    expect(await homesForGuest(guest)).toHaveLength(1);
    expect(await photo()).toBeTruthy();
    await sql`UPDATE listings SET status='published' WHERE id=${listing}`;
    const { id } = (await claim()).claim;
    expect(await openClaims(host)).toMatchObject([{ id, asHost: true, state: "waiting" }]);
    await sql`UPDATE users SET is_banned=true WHERE id=${guest}`;
    expect(await openClaims(host)).toEqual([]);
    expect((await answer(host, id, { action: "confirm" })).status).toBe(409);
    await sql`UPDATE users SET is_banned=true WHERE id=${host}`;
    expect((await claim(25, 30, other)).status).toBe(400);
    expect(await homesForGuest(other, "itest_claim_host")).toEqual([]);
    await sql`UPDATE users SET is_banned=false WHERE id=${host}`;
    await sql`UPDATE listings SET status='hidden' WHERE id=${listing}`;
    expect((await claim(25, 30, other)).status).toBe(400);
  });

  it("tells the guest when their search still shows dates as found that nobody confirmed", async () => {
    let search = await createRequest(sql, guest, "open");
    const cover = async () => {
      currentUserId = guest;
      const { PATCH } = await import("@/app/api/requests/[id]/route");
      const response = await settled(await PATCH(json("PATCH", { operation: "cover", start: day(12), end: day(20), home: { listing: String(listing) } }), at(search)));
      return (await response.json()).claim.id as string;
    };
    const first = await cover();
    await answer(host, first, { action: "confirm", startsOn: day(11), endsOn: day(14) });
    expect(messagesTo(882002).at(-1)).toMatch(/is confirmed[\s\S]*still shows[\s\S]*Restore dates/);

    await sql`DELETE FROM stays WHERE host_id=${host}`;
    await sql`DELETE FROM stay_claims`;
    await sql`DELETE FROM housing_requests WHERE id=${search}`;
    await sql`UPDATE availability_blocks SET start_day=${today + 10}, end_day=${today + 40} WHERE listing_id=${listing}`;
    search = await createRequest(sql, guest, "open");
    const second = await cover();
    await answer(host, second, { action: "decline" });
    expect(messagesTo(882002).at(-1)).toMatch(/isn’t confirmed[\s\S]*Restore dates/);

    await answer(host, second, { action: "confirm" });
    expect(messagesTo(882002).at(-1)).toMatch(/is confirmed/);
    expect(messagesTo(882002).at(-1)).not.toContain("Restore dates");
  });

  it("asks whose home it was together with the found dates of a search", async () => {
    const search = await createRequest(sql, guest, "open");
    currentUserId = guest;
    const { PATCH } = await import("@/app/api/requests/[id]/route");
    const cover = (body: object) => PATCH(json("PATCH", { operation: "cover", start: day(12), end: day(20), ...body }), at(search)).then(settled);
    // A wrong home changes nothing about the search.
    expect((await cover({ home: { listing: 999999999 } })).status).toBe(400);
    expect((await sql`SELECT covered_periods FROM housing_requests WHERE id=${search}`)[0].covered_periods).toBeNull();
    const response = await cover({ home: { listing: String(listing) } });
    expect(await response.json()).toMatchObject({ complete: false, claim: { kind: "asked", host: "Test" } });
    expect((await sql`SELECT periods FROM stay_claims`)[0].periods).toEqual([{ startDay: today + 12, endDay: today + 20 }]);
    expect(messagesTo(882001)).toHaveLength(1);
  });

  async function endPosts() {
    const { expireListingPeriods } = await import("@/lib/listing-lifecycle");
    const { askAboutEndedPosts } = await import("@/lib/stay-claim-news");
    await expireListingPeriods();
    await askAboutEndedPosts();
    await expireListingPeriods();
    await askAboutEndedPosts();
    return sql`SELECT * FROM post_outcomes ORDER BY created_at`;
  }

  it("asks a host once after the dates have passed, and records who stayed", async () => {
    await sql`UPDATE availability_blocks SET start_day=${today - 20},end_day=${today} WHERE listing_id=${listing}`;
    const [question] = await endPosts();
    expect(messagesTo(882001)).toEqual([expect.stringContaining("Did someone stay with you?")]);
    expect((await found(host, question.id, { answer: "no" })).status).toBe(204);
    expect((await found(guest, question.id, { answer: "no" })).status).toBe(409);
    const yes = { guest: { kind: "member", id: guest }, startsOn: day(-15), endsOn: day(-1) };
    expect((await found(host, question.id, yes)).status).toBe(200);
    expect((await found(host, question.id, yes)).status).toBe(409);
    expect(await stays()).toMatchObject([{ guest_id: guest, starts_on: today - 15, ends_on: today - 1 }]);
    expect(await postStatus()).toBe("taken");
    expect(messagesTo(882002)).toEqual([expect.stringContaining("recorded your stay")]);
    expect(messagesTo(882002)[0]).not.toContain("Make yourself at home");
  });

  it("asks a home seeker once and leads to the host's confirmation", async () => {
    const search = await createRequest(sql, guest, "open");
    await sql`UPDATE housing_requests SET check_in=${today - 9},check_out=${today} WHERE id=${search}`;
    const [question] = await endPosts();
    expect(messagesTo(882002)).toEqual([expect.stringContaining("Did you find a place to stay?")]);
    const response = await found(guest, question.id, { home: String(listing), startsOn: day(-9), endsOn: day(0) });
    expect(await response.json()).toMatchObject({ claim: { kind: "asked" } });
    expect(messagesTo(882001)).toHaveLength(1);
    expect((await sql`SELECT status FROM housing_requests WHERE id=${search}`)[0].status).toBe("found");
  });

  it("doesn't ask when a stay was recorded or dates were found", async () => {
    await sql`INSERT INTO stays (listing_id,listing_title,host_id,guest_outside,starts_on,ends_on) VALUES (${listing},'Test room',${host},true,${today - 20},${today - 10})`;
    await sql`UPDATE availability_blocks SET start_day=${today - 10},end_day=${today} WHERE listing_id=${listing}`;
    const search = await createRequest(sql, guest, "open");
    await sql`UPDATE housing_requests SET check_in=${today - 9},check_out=${today},covered_periods=${sql.json([{ startDay: today - 20, endDay: today - 9 }])} WHERE id=${search}`;
    expect(await endPosts()).toHaveLength(0);
    expect(tg.sends()).toEqual([]);
    expect(await postStatus()).toBe("archived");
  });
});
