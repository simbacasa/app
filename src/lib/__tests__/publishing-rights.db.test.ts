/**
 * Launch-free publishing, end to end: the real route handlers, the real
 * publishing transaction and the database trigger, with a fixed clock and a
 * test-only campaign start. Runs every case for offers AND searches
 * (required case 14). Only the session, geocoding and `after` are stubbed.
 */
import { describe, it, expect, vi, beforeAll, afterAll, beforeEach, afterEach } from "vitest";
import { hasTestDatabase, testSql, createUser, cleanup } from "@/test/db-fixtures";

let currentUserId = "";
vi.mock("next/server", () => ({ after: () => {} }));
vi.mock("@/lib/geo", async (orig) => ({
  ...(await orig<typeof import("@/lib/geo")>()),
  geocodeAddress: async () => ({ ok: true, result: {
    lat: 52.48, lng: 13.43, displayName: "Teststraße 1, Berlin", city: "Berlin", country: "DE",
  } }),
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
  return { ...real, requireUser: user, requireContactableUser: user, requirePublisher: user };
});

type Kind = "offer" | "search";

// Test-only campaign: day 1 = 2027-03-01, day 42 = 2027-04-11, day 43 = 2027-04-12 (Berlin).
const START = "2027-03-01";
const DAY_1 = "2027-03-01T09:00:00+01:00";
const DAY_10 = "2027-03-10T09:00:00+01:00";
const DAY_42_LAST_SECOND = "2027-04-11T23:59:59+02:00";
const DAY_43_FIRST_SECOND = "2027-04-12T00:00:00+02:00";
const DAY_60 = "2027-04-29T09:00:00+02:00";
const DAY_200 = "2027-09-15T09:00:00+02:00";

const setClock = (iso: string) => vi.setSystemTime(new Date(iso));
const iso = (offsetDays: number) => new Date(Date.now() + offsetDays * 86_400_000).toISOString().slice(0, 10);
const jsonReq = (method: string, body: unknown) =>
  new Request("http://localhost/api", { method, headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
const params = (id: number) => ({ params: Promise.resolve({ id: String(id) }) });

const offerBody = (title = "Room in Neukölln") => ({
  title, description: "Bright room", address: "Teststraße 1, 12043 Berlin", lat: 52.48, lng: 13.43,
  priceNightCents: null, priceWeekCents: null, priceMonthCents: 60000,
  roomType: "shared", flatmateCount: 1, maxGuests: 1, flintaOnly: false, depositCents: 0,
  anmeldung: false, petsAllowed: false, minNights: null, maxNights: null,
  blocks: [{ start: iso(5), end: iso(300) }], flexibleDays: [], photoKeys: [], fairRentPledge: true,
});
const searchBody = (note: string | null = null) => ({
  checkIn: iso(5), checkOut: iso(300), datesFlexible: false, city: "Berlin", country: "DE",
  cityLat: 52.52, cityLng: 13.405, areas: [], note, roomType: "either", guests: 1,
  withChildren: false, withPets: false, maxBudgetCents: null, budgetPeriod: "month",
  needsAnmeldung: false, flintaOnly: false,
});

/** The same verbs for both kinds, through the real routes. */
const api = {
  async create(kind: Kind, variant?: string): Promise<Response> {
    if (kind === "offer") return (await import("@/app/api/listings/route")).POST(jsonReq("POST", offerBody(variant)));
    return (await import("@/app/api/requests/route")).POST(jsonReq("POST", searchBody(variant ?? null)));
  },
  async edit(kind: Kind, id: number, variant: string): Promise<Response> {
    if (kind === "offer") return (await import("@/app/api/listings/[id]/route")).PUT(jsonReq("PUT", offerBody(variant)), params(id));
    return (await import("@/app/api/requests/[id]/route")).PUT(jsonReq("PUT", searchBody(variant)), params(id));
  },
  async set(kind: Kind, id: number, to: "live" | "withdrawn" | "fulfilled"): Promise<Response> {
    const status = kind === "offer"
      ? { live: "published", withdrawn: "archived", fulfilled: "taken" }[to]
      : { live: "open", withdrawn: "closed", fulfilled: "found" }[to];
    const mod = kind === "offer" ? await import("@/app/api/listings/[id]/route") : await import("@/app/api/requests/[id]/route");
    return mod.PATCH(jsonReq("PATCH", { status }), params(id));
  },
};

async function createdId(res: Response): Promise<number> {
  expect(res.status).toBe(200);
  return (await res.json()).id as number;
}

describe.skipIf(!hasTestDatabase)("launch-free publishing (database)", () => {
  const sql = hasTestDatabase ? testSql() : null!;
  const tableOf = (kind: Kind) => (kind === "offer" ? "listings" : "housing_requests");
  const liveStatus = (kind: Kind) => (kind === "offer" ? "published" : "open");

  const row = async (kind: Kind, id: number) => (await sql`SELECT status, first_published_at, publish_basis,
      publish_basis_campaign, publish_basis_source, launch_free_ended_at, launch_free_end_reason, paused_reason
    FROM ${sql(tableOf(kind))} WHERE id = ${id}`)[0];
  const liveCount = async (kind: Kind) => Number((await sql`SELECT count(*) AS n FROM ${sql(tableOf(kind))}
    WHERE ${sql(kind === "offer" ? "host_id" : "seeker_id")} = ${currentUserId}
      AND status = ${liveStatus(kind)}`)[0].n);
  const giveMembership = (from: string, to: string, userId = currentUserId) => sql`
    INSERT INTO publishing_memberships (user_id, starts_at, ends_at, source)
    VALUES (${userId}, ${new Date(from)}, ${new Date(to)}, 'admin')`;
  const sweep = async () => (await import("@/lib/publishing-rights")).pausePostsWithoutRight(new Date());

  beforeAll(() => cleanup(sql));
  afterAll(async () => { await cleanup(sql); await sql.end(); });
  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.stubEnv("LAUNCH_CAMPAIGN_START", START);
    vi.stubEnv("LAUNCH_CAMPAIGN_DAYS", "42");
    await cleanup(sql);
    currentUserId = "itest_launch";
    await createUser(sql, currentUserId);
  });
  afterEach(() => { vi.useRealTimers(); vi.unstubAllEnvs(); });

  describe.each(["offer", "search"] as const)("%s", (kind) => {
    it("1. published on campaign day 1 → launch-free, with provenance stored", async () => {
      setClock(DAY_1);
      const id = await createdId(await api.create(kind));
      const r = await row(kind, id);
      expect(r).toMatchObject({ status: liveStatus(kind), publish_basis: "launch_free",
        publish_basis_campaign: "launch-2027-03-01", publish_basis_source: "publish", launch_free_ended_at: null });
      expect(r.first_published_at.toISOString()).toBe(new Date(DAY_1).toISOString());
    });

    it("2. published in the last second of day 42 → launch-free", async () => {
      setClock(DAY_42_LAST_SECOND);
      const id = await createdId(await api.create(kind));
      expect((await row(kind, id)).publish_basis).toBe("launch_free");
    });

    it("3. stays free after the campaign ends, and the daily check leaves it alone", async () => {
      setClock(DAY_10);
      const id = await createdId(await api.create(kind));
      setClock(DAY_200);
      const paused = await sweep();
      expect(paused[kind === "offer" ? "offers" : "searches"]).not.toContain(id);
      expect(await row(kind, id)).toMatchObject({ status: liveStatus(kind), publish_basis: "launch_free" });
    });

    it("4. a new post on day 43 needs a membership (402); with one it is membership-based", async () => {
      setClock(DAY_43_FIRST_SECOND);
      const refused = await api.create(kind);
      expect(refused.status).toBe(402);
      expect(await refused.json()).toMatchObject({ needsPublishingMembership: true });
      expect(await liveCount(kind)).toBe(0);

      await giveMembership("2027-04-01T00:00:00Z", "2028-04-01T00:00:00Z");
      const id = await createdId(await api.create(kind));
      expect((await row(kind, id)).publish_basis).toBe("membership");
    });

    it("5. edited after day 42 → still free, first publication unchanged", async () => {
      setClock(DAY_10);
      const id = await createdId(await api.create(kind));
      const before = await row(kind, id);
      setClock(DAY_60);
      expect((await api.edit(kind, id, "Edited after the campaign")).status).toBe(200);
      const after = await row(kind, id);
      expect(after).toMatchObject({ status: liveStatus(kind), publish_basis: "launch_free", launch_free_ended_at: null });
      expect(after.first_published_at.toISOString()).toBe(before.first_published_at.toISOString());
    });

    it("6. paused for confirmation → keeps its free status; 7. reactivated after the campaign → still free", async () => {
      const { pauseForConfirmation } = await import("@/lib/publishing-rights");
      const { getDb } = await import("@/db");
      setClock(DAY_10);
      const id = await createdId(await api.create(kind));
      setClock(DAY_60);
      await pauseForConfirmation(getDb(), kind, id, new Date());
      expect(await row(kind, id)).toMatchObject({ status: "paused", paused_reason: "confirmation",
        publish_basis: "launch_free", launch_free_ended_at: null });

      setClock(DAY_200);
      expect((await api.set(kind, id, "live")).status).toBe(200);
      expect(await row(kind, id)).toMatchObject({ status: liveStatus(kind), paused_reason: null,
        publish_basis: "launch_free", launch_free_ended_at: null });
    });

    it("8. the owner's membership expiring doesn't touch a launch-free post", async () => {
      await giveMembership("2027-01-01T00:00:00Z", "2027-05-01T00:00:00Z");
      setClock(DAY_10);
      const id = await createdId(await api.create(kind));
      setClock(DAY_200); // membership long over
      await sweep();
      expect(await row(kind, id)).toMatchObject({ status: liveStatus(kind), publish_basis: "launch_free" });
    });

    it("9. membership expiry pauses a membership-based post; renewal lets the owner put it back up", async () => {
      await giveMembership("2027-04-01T00:00:00Z", "2027-06-01T00:00:00Z");
      setClock(DAY_60);
      const id = await createdId(await api.create(kind));

      setClock("2027-05-31T12:00:00+02:00");
      await sweep();
      expect((await row(kind, id)).status).toBe(liveStatus(kind));

      setClock("2027-06-02T12:00:00+02:00");
      const paused = await sweep();
      expect(paused[kind === "offer" ? "offers" : "searches"]).toContain(id);
      expect(await row(kind, id)).toMatchObject({ status: "paused", paused_reason: "membership" });
      expect((await api.set(kind, id, "live")).status).toBe(402);

      await giveMembership("2027-06-02T00:00:00Z", "2028-06-02T00:00:00Z");
      expect((await api.set(kind, id, "live")).status).toBe(200);
      expect(await row(kind, id)).toMatchObject({ status: liveStatus(kind), paused_reason: null, publish_basis: "membership" });
    });

    it("10. a copy of an old free post made after the campaign needs a membership", async () => {
      setClock(DAY_10);
      const original = await createdId(await api.create(kind, "Same place"));
      setClock(DAY_60);
      expect((await api.set(kind, original, "withdrawn")).status).toBe(200);
      expect((await api.create(kind, "Same place")).status).toBe(402);
      // The original's status can't be copied or edited over in the database either.
      await expect(sql`UPDATE ${sql(tableOf(kind))} SET publish_basis = 'launch_free', launch_free_ended_at = NULL
        WHERE id = ${original}`).rejects.toThrow(/immutable|can't|cannot/i);
    });

    it.each(["withdrawn", "fulfilled"] as const)("11. %s → the free status ends for good", async (how) => {
      setClock(DAY_10);
      const id = await createdId(await api.create(kind));
      setClock(DAY_60);
      expect((await api.set(kind, id, how)).status).toBe(200);
      expect(await row(kind, id)).toMatchObject({ publish_basis: "launch_free",
        launch_free_end_reason: how === "withdrawn" ? "withdrawn" : "fulfilled" });
      expect((await row(kind, id)).launch_free_ended_at).not.toBeNull();
      expect((await api.set(kind, id, "live")).status).toBe(402);
      expect((await api.edit(kind, id, "Put back up by editing")).status).toBe(402);
    });

    it("date expiry is not a withdrawal: an expired free offer can be put back up after the campaign", async () => {
      if (kind === "search") return; // searches expire by date without a status change
      setClock(DAY_10);
      const id = await createdId(await api.create(kind));
      await sql`UPDATE listings SET status = 'archived' WHERE id = ${id}`; // what the daily expiry does
      setClock(DAY_60);
      expect((await api.edit(kind, id, "New dates")).status).toBe(200);
      expect(await row(kind, id)).toMatchObject({ status: "published", publish_basis: "launch_free", launch_free_ended_at: null });
    });

    it("12. concurrent publishing can't bypass the 2-post limit or the campaign end", async () => {
      setClock(DAY_10);
      const results = await Promise.all(Array.from({ length: 8 }, () => api.create(kind)));
      expect(results.filter((r) => r.status === 200)).toHaveLength(2);
      expect(results.filter((r) => r.status === 409)).toHaveLength(6);
      expect(await liveCount(kind)).toBe(2);

      const ids = (await sql`SELECT id FROM ${sql(tableOf(kind))}
        WHERE ${sql(kind === "offer" ? "host_id" : "seeker_id")} = ${currentUserId}`).map((r) => Number(r.id));
      for (const id of ids) expect((await api.set(kind, id, "withdrawn")).status).toBe(200);
      setClock(DAY_60);
      const again = await Promise.all([...ids, ...ids].map((id) => api.set(kind, id, "live")));
      expect(again.every((r) => r.status === 402)).toBe(true);
      expect(await liveCount(kind)).toBe(0);
    });

    it("13. the boundary is the same instant for publishing and for the daily check", async () => {
      setClock(DAY_42_LAST_SECOND);
      const lastFree = await createdId(await api.create(kind, "Last free"));
      setClock(DAY_43_FIRST_SECOND);
      expect((await api.create(kind, "First paid")).status).toBe(402);
      await sweep();
      expect(await row(kind, lastFree)).toMatchObject({ status: liveStatus(kind), publish_basis: "launch_free" });
    });
  });

  it("14. offers and searches get identical decisions across the same timeline", async () => {
    const outcomes: Record<Kind, number[]> = { offer: [], search: [] };
    for (const kind of ["offer", "search"] as const) {
      await cleanup(sql);
      await createUser(sql, currentUserId);
      setClock(DAY_1); const a = await api.create(kind); outcomes[kind].push(a.status);
      const id = (await a.json()).id;
      setClock(DAY_42_LAST_SECOND);
      const b = await api.create(kind, "Second post"); outcomes[kind].push(b.status);
      outcomes[kind].push((await api.set(kind, (await b.json()).id, "withdrawn")).status); // free a slot
      setClock(DAY_43_FIRST_SECOND); outcomes[kind].push((await api.create(kind, "Third post")).status);
      setClock(DAY_60); outcomes[kind].push((await api.edit(kind, id, "edited")).status);
      outcomes[kind].push((await api.set(kind, id, "fulfilled")).status);
      outcomes[kind].push((await api.set(kind, id, "live")).status);
    }
    expect(outcomes.offer).toEqual([200, 200, 200, 402, 200, 200, 402]);
    expect(outcomes.search).toEqual(outcomes.offer);
  });

  it("without a configured campaign (pilot), posts are pre-launch and not gated", async () => {
    vi.stubEnv("LAUNCH_CAMPAIGN_START", "");
    setClock(DAY_200);
    const id = await createdId(await api.create("search"));
    expect(await row("search", id)).toMatchObject({ publish_basis: "pre_launch", publish_basis_campaign: null });
  });
});
