/**
 * P0-D: at most two live offers and two live searches per member, enforced
 * server-side and safe under concurrent requests. Runs the real route
 * handlers against a disposable database; only the session is stubbed.
 */
import { describe, it, expect, vi, beforeAll, afterAll, beforeEach } from "vitest";
import { fromDayNumber, todayInBerlin } from "@/lib/dates";
import { hasTestDatabase, testSql, createUser, createListing, createRequest, cleanup } from "@/test/db-fixtures";

let currentUserId = "";
vi.mock("next/server", () => ({ after: () => {} }));
vi.mock("@/lib/hq-session", () => ({
  requireHqWrite: async () => ({ id: "itest_hq", role: "owner", lane: "local" }),
  hqCanWrite: () => true,
  requireHqIdentityAccess: () => {},
  recordHqAudit: async () => {},
  recordHqOutcome: async () => {},
}));
vi.mock("@/lib/session", async (orig) => {
  const real = await orig<typeof import("@/lib/session")>();
  const user = async () => {
    const { getDb } = await import("@/db");
    const { users } = await import("@/db/schema");
    const { eq } = await import("drizzle-orm");
    const [u] = await getDb().select().from(users).where(eq(users.id, currentUserId));
    return u;
  };
  return { ...real, requireUser: user, requireApprovedMember: user, requirePublisher: user, requireAdmin: user };
});

const d = (offset: number) => new Date(Date.now() + offset * 86_400_000).toISOString().slice(0, 10);
const searchBody = () => ({
  checkIn: d(20), checkOut: d(50), datesFlexible: false, city: "Berlin", country: "DE",
  cityLat: 52.52, cityLng: 13.405, areas: [], note: null, roomType: "either", guests: 1,
  withChildren: false, withPets: false, maxBudgetCents: null, budgetPeriod: "month",
  needsAnmeldung: false, flintaOnly: false,
});
const jsonReq = (method: string, body: unknown) =>
  new Request("http://localhost/api", { method, headers: { "content-type": "application/json" }, body: JSON.stringify(body) });

describe.skipIf(!hasTestDatabase)("post limits (database)", () => {
  const sql = hasTestDatabase ? testSql() : null!;
  beforeAll(() => cleanup(sql));
  afterAll(async () => { vi.unstubAllEnvs(); await cleanup(sql); await sql.end(); });
  beforeEach(async () => {
    await cleanup(sql);
    currentUserId = "itest_limits";
    await createUser(sql, currentUserId);
    vi.stubEnv("CHARGING_STARTS", fromDayNumber(todayInBerlin() + 32));
  });

  const activeOffers = async () => Number((await sql`SELECT count(*) AS n FROM listings
    WHERE host_id = ${currentUserId} AND status = 'published'`)[0].n);
  const activeSearches = async () => Number((await sql`SELECT count(*) AS n FROM housing_requests
    WHERE seeker_id = ${currentUserId} AND status = 'open'`)[0].n);

  it("excludes unverified posts from discovery and preserves their records", async () => {
    const offer = await createListing(sql, currentUserId, "published");
    const search = await createRequest(sql, currentUserId, "open");
    const { getActiveMemberSearch } = await import("@/lib/requests");
    const { listingPostText } = await import("@/lib/bot");
    const { getDb } = await import("@/db");
    await sql`UPDATE users SET id_check_status = 'none' WHERE id = ${currentUserId}`;
    expect(await getActiveMemberSearch(search)).toBeNull();
    expect(await listingPostText(offer, getDb())).toBeNull();
    const { publishWithinLimit } = await import("@/lib/post-limits");
    await expect(publishWithinLimit("offer", currentUserId, { postId: offer }, async () => true))
      .rejects.toThrow("We need to check your ID before you can publish.");
    await sql`UPDATE users SET id_check_status = 'verified' WHERE id = ${currentUserId}`;
    expect(await getActiveMemberSearch(search)).toMatchObject({ id: search });
    expect(await listingPostText(offer, getDb())).toContain("Test room");
  });

  async function addCoverPhotos(ids: number[]) {
    for (const id of ids) await sql`insert into listing_photos (listing_id, r2_key, sort_order, created_at)
      values (${id}, ${`listings/${id}/cover.jpg`}, 0, 0)`;
  }

  it("10 concurrent reactivations in the same city leave only one live", async () => {
    const { PATCH } = await import("@/app/api/listings/[id]/route");
    const ids = [];
    for (let index = 0; index < 10; index++) ids.push(await createListing(sql, currentUserId));
    await addCoverPhotos(ids);
    const results = await Promise.all(ids.map((id) =>
      PATCH(jsonReq("PATCH", { status: "published" }), { params: Promise.resolve({ id: String(id) }) })));
    expect(await activeOffers()).toBe(1);
    expect(results.filter((r) => r.status === 200)).toHaveLength(1);
    const conflicts = results.filter((r) => r.status === 409);
    expect(conflicts).toHaveLength(9);
    expect(await conflicts[0].json()).toMatchObject({ code: "offer_city_limit" });
  });

  it("10 concurrent new searches leave at most 2 live; the third gets 409", async () => {
    const { POST } = await import("@/app/api/requests/route");
    const results = await Promise.all(Array.from({ length: 10 }, () => POST(jsonReq("POST", searchBody()))));
    expect(await activeSearches()).toBe(2);
    expect(results.filter((r) => r.status === 409)).toHaveLength(8);
    const body = await results.find((r) => r.status === 409)!.json();
    expect(body.error).toMatch(/already have two searches online/);
  });

  it("keeps the offer and search limits independent under mixed concurrent writes", async () => {
    const { PATCH } = await import("@/app/api/listings/[id]/route");
    const { POST } = await import("@/app/api/requests/route");
    const ids = await Promise.all([1, 2, 3].map(() => createListing(sql, currentUserId)));
    await addCoverPhotos(ids);
    await sql`UPDATE listings SET city = CASE id WHEN ${ids[1]} THEN 'Hamburg' ELSE 'Munich' END WHERE id IN (${ids[1]}, ${ids[2]})`;
    const replies = await Promise.all([
      ...ids.map((id) => PATCH(jsonReq("PATCH", { status: "published" }), { params: Promise.resolve({ id: String(id) }) })),
      ...[1, 2, 3].map(() => POST(jsonReq("POST", searchBody()))),
    ]);
    expect(replies.filter((response) => response.status === 200)).toHaveLength(4);
    expect(await activeOffers()).toBe(2);
    expect(await activeSearches()).toBe(2);
  });

  it("does not let moderation restore an offer above the limit", async () => {
    await createListing(sql, currentUserId, "published");
    await createListing(sql, currentUserId, "published");
    const hidden = await createListing(sql, currentUserId, "hidden");
    const { POST } = await import("@/app/api/admin/route");
    expect((await POST(jsonReq("POST", { action: "unhide", listingId: hidden, reason: "Moderation test" }))).status).toBe(409);
    expect((await sql`SELECT status FROM listings WHERE id = ${hidden}`)[0].status).toBe("hidden");
  });

  it("concurrent reopening of closed searches is also capped", async () => {
    const { PATCH } = await import("@/app/api/requests/[id]/route");
    const ids = await Promise.all(Array.from({ length: 6 }, () => createRequest(sql, currentUserId, "closed")));
    await Promise.all(ids.map((id) =>
      PATCH(jsonReq("PATCH", { status: "open" }), { params: Promise.resolve({ id: String(id) }) })));
    expect(await activeSearches()).toBe(2);
  });

  it("drafts, taken, archived, found, closed and expired posts don't count; it isn't a lifetime limit", async () => {
    for (const status of ["draft", "taken", "archived", "archived", "taken"]) await createListing(sql, currentUserId, status);
    for (const status of ["found", "closed", "closed"]) await createRequest(sql, currentUserId, status);
    // An "open" search whose dates have passed is expired, not live.
    await sql`INSERT INTO housing_requests (seeker_id, check_in, check_out, room_type, status, created_at, updated_at)
      VALUES (${currentUserId}, 100, 200, 'either', 'open', 0, 0)`;
    const offers = await import("@/app/api/listings/[id]/route");
    const searches = await import("@/app/api/requests/route");
    const fresh = await createListing(sql, currentUserId, "archived");
    const fresh2 = await createListing(sql, currentUserId, "archived");
    await sql`UPDATE listings SET city = 'Hamburg' WHERE id = ${fresh2}`;
    await addCoverPhotos([fresh, fresh2]);
    for (const id of [fresh, fresh2]) {
      const r = await offers.PATCH(jsonReq("PATCH", { status: "published" }), { params: Promise.resolve({ id: String(id) }) });
      expect(r.status).toBe(200);
    }
    expect((await searches.POST(jsonReq("POST", searchBody()))).status).toBe(200);
    expect((await searches.POST(jsonReq("POST", searchBody()))).status).toBe(200);
    expect((await searches.POST(jsonReq("POST", searchBody()))).status).toBe(409);
  });

  it("editing a post that is already live never trips the limit (even with legacy extras)", async () => {
    const ids = await Promise.all([1, 2, 3].map(() => createRequest(sql, currentUserId, "open")));
    const { PUT } = await import("@/app/api/requests/[id]/route");
    const [existing] = await sql`SELECT check_in, check_out FROM housing_requests WHERE id = ${ids[0]}`;
    const details = {
      ...searchBody(), checkIn: fromDayNumber(existing.check_in), checkOut: fromDayNumber(existing.check_out),
    };
    const r = await PUT(jsonReq("PUT", details), { params: Promise.resolve({ id: String(ids[0]) }) });
    expect(r.status).toBe(200);
  });

  it("pausing a post with fixed dates makes room, and putting it back up respects the limit and the membership", async () => {
    const offers = await import("@/app/api/listings/[id]/route");
    const searches = await import("@/app/api/requests/[id]/route");
    const listings = await Promise.all([1, 2, 3].map(() => createListing(sql, currentUserId, "archived")));
    await sql`UPDATE listings SET status = 'published', city = 'Test city ' || id WHERE id IN ${sql(listings.slice(0, 2))}`;
    await sql`UPDATE listings SET city = 'Hamburg' WHERE id = ${listings[2]}`;
    await addCoverPhotos(listings);
    const requests = await Promise.all(["open", "open", "closed"].map(status => createRequest(sql, currentUserId, status)));
    for (const { route, ids, live, limit } of [
      { route: offers, ids: listings, live: "published", limit: /two homes online/ },
      { route: searches, ids: requests, live: "open", limit: /two searches online/ },
    ]) {
      const change = (id: number, status: string) =>
        route.PATCH(jsonReq("PATCH", { status }), { params: Promise.resolve({ id: String(id) }) });
      expect((await change(ids[0], "paused")).status).toBe(200);
      expect((await change(ids[2], live)).status).toBe(200);
      const refused = await change(ids[0], live);
      expect(refused.status).toBe(409);
      expect((await refused.json()).error).toMatch(limit);

      expect((await change(ids[1], "paused")).status).toBe(200);
      vi.stubEnv("CHARGING_STARTS", fromDayNumber(todayInBerlin() - 1));
      const unpaid = await change(ids[0], live);
      expect(unpaid.status).toBe(402);
      expect(await unpaid.json()).toMatchObject({ needsPublishingMembership: true });
      vi.stubEnv("CHARGING_STARTS", fromDayNumber(todayInBerlin() + 32));
      expect((await change(ids[0], live)).status).toBe(200);
    }
  });

  it("a paused free launch post comes back without a membership, unless it has a later end date", async () => {
    const offers = await import("@/app/api/listings/[id]/route");
    const searches = await import("@/app/api/requests/[id]/route");
    const offer = await createListing(sql, currentUserId, "paused");
    await addCoverPhotos([offer]);
    const search = await createRequest(sql, currentUserId, "paused");
    const context = (id: number) => ({ params: Promise.resolve({ id: String(id) }) });
    vi.stubEnv("CHARGING_STARTS", fromDayNumber(todayInBerlin() - 1));
    await sql`UPDATE listings SET launch_entitled = false WHERE id = ${offer}`;
    expect((await offers.PATCH(jsonReq("PATCH", { status: "published" }), context(offer))).status).toBe(402);
    await sql`UPDATE listings SET launch_entitled = true WHERE id = ${offer}`;
    await sql`UPDATE housing_requests SET launch_entitled = true WHERE id = ${search}`;
    expect((await offers.PATCH(jsonReq("PATCH", { status: "published" }), context(offer))).status).toBe(200);

    const [dates] = await sql`SELECT check_in, check_out FROM housing_requests WHERE id = ${search}`;
    const later = { ...searchBody(), checkIn: fromDayNumber(dates.check_in), checkOut: fromDayNumber(dates.check_out + 5) };
    expect((await searches.PUT(jsonReq("PUT", later), context(search))).status).toBe(402);
    expect((await searches.PATCH(jsonReq("PATCH", { status: "open" }), context(search))).status).toBe(200);

    expect(await sql`SELECT launch_entitled FROM listings WHERE id = ${offer}
      UNION ALL SELECT launch_entitled FROM housing_requests WHERE id = ${search}`)
      .toEqual([{ launch_entitled: true }, { launch_entitled: true }]);
  });

  it("another member's limit is independent", async () => {
    await createUser(sql, "itest_other");
    await Promise.all([1, 2].map(() => createRequest(sql, "itest_other", "open")));
    const { POST } = await import("@/app/api/requests/route");
    expect((await POST(jsonReq("POST", searchBody()))).status).toBe(200);
  });

  it("a host can't put back up a place an admin hid", async () => {
    const id = await createListing(sql, currentUserId, "hidden");
    const { PATCH } = await import("@/app/api/listings/[id]/route");
    const r = await PATCH(jsonReq("PATCH", { status: "published" }), { params: Promise.resolve({ id: String(id) }) });
    expect(r.status).toBe(403);
  });
});

// These tests isolate draft and publication rules from the external Telegram service.
vi.mock("@/lib/telegram-username", async importOriginal => ({
  ...await importOriginal<typeof import("../telegram-username")>(),
  requirePublishingTelegram: async () => {},
}));
