/**
 * Paid publishing, end to end: the real route handlers and the real
 * publishing transaction, with a fixed clock and a test-only charging date.
 * Runs every case for offers AND searches. Only the session, geocoding and
 * `after` and photo object reads are stubbed.
 */
import { describe, it, expect, vi, beforeAll, afterAll, beforeEach, afterEach } from "vitest";
import { hasTestDatabase, testSql, createUser, cleanup } from "@/test/db-fixtures";

let currentUserId = "";
const { checkTelegram } = vi.hoisted(() => ({ checkTelegram: vi.fn(async () => {}) }));
vi.mock("next/server", () => ({ after: () => {} }));
vi.mock("@/lib/photos", async (orig) => {
  const { readFile } = await import("node:fs/promises");
  const sharp = (await import("sharp")).default;
  const source = await readFile(new URL("../../../public/samples/homes/altbau-main.jpg", import.meta.url));
  const fixture = await sharp(source).resize({ width: 640, withoutEnlargement: true }).jpeg().toBuffer();
  return {
    ...(await orig<typeof import("@/lib/photos")>()),
    readListingPhoto: async () => new Response(new Uint8Array(fixture), {
      headers: { "content-type": "image/jpeg", "content-length": String(fixture.length) },
    }),
  };
});
vi.mock("@/lib/geo", async (orig) => ({
  ...(await orig<typeof import("@/lib/geo")>()),
  geocodePublicLocation: async () => ({ ok: true, result: {
    lat: 52.48, lng: 13.43, displayName: "Berlin", city: "Berlin", country: "DE",
    publicLocation: { neighbourhood: null, cityLat: 52.52, cityLng: 13.405 },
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
  return { ...real, requireUser: user, requireApprovedMember: user, requirePublisher: user };
});

type Kind = "offer" | "search";

// Test-only charging date (Berlin): free until the end of 10 Jan 2027.
const CHARGING = "2027-01-11";
const BEFORE = "2027-01-05T09:00:00+01:00";
const LAST_FREE_SECOND = "2027-01-10T23:59:59+01:00";
const FIRST_PAID_SECOND = "2027-01-11T00:00:00+01:00";
const LATER = "2027-03-01T09:00:00+01:00";

const setClock = (iso: string) => vi.setSystemTime(new Date(iso));
// Keep the post's dates fixed as the test clock moves through the charging date.
const checkIn = "2027-04-01";
const checkOut = "2027-11-01";
const jsonReq = (method: string, body: unknown) =>
  new Request("http://localhost/api", { method, headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
const params = (id: number) => ({ params: Promise.resolve({ id: String(id) }) });

const offerBody = (title = "Room in Neukölln") => ({
  title, description: "Bright room", publicLocation: { city: "Berlin", country: "DE", neighbourhood: null },
  priceNightCents: null, priceWeekCents: null, priceMonthCents: 60000,
  utilitiesIncluded: true, mandatoryCosts: "None",
  roomType: "shared", flatmateCount: 1, maxGuests: 1, flintaOnly: false, depositCents: 0,
  anmeldung: false, petsAllowed: false, minNights: null, maxNights: null,
  blocks: [{ start: checkIn, end: checkOut }], flexibleDays: [], photoKeys: [`uploads/${currentUserId}/00000000-0000-4000-8000-000000000001.jpg`], fairRentPledge: true, personalHome: true, authorisedToRent: true,
});
const searchBody = (note: string | null = null) => ({
  checkIn, checkOut, datesFlexible: false, city: "Berlin", country: "DE",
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

describe.skipIf(!hasTestDatabase)("paid publishing (database)", () => {
  const sql = hasTestDatabase ? testSql() : null!;
  const tableOf = (kind: Kind) => (kind === "offer" ? "listings" : "housing_requests");
  const liveStatus = (kind: Kind) => (kind === "offer" ? "published" : "open");
  const status = async (kind: Kind, id: number) =>
    (await sql`SELECT status FROM ${sql(tableOf(kind))} WHERE id = ${id}`)[0].status as string;
  const giveMembership = (from: string, to: string, userId = currentUserId) => sql`
    INSERT INTO publishing_memberships (user_id, starts_at, ends_at, source)
    VALUES (${userId}, ${new Date(from)}, ${new Date(to)}, 'admin')`;
  const refused = async (res: Response) => {
    expect(res.status).toBe(402);
    expect(await res.json()).toMatchObject({ needsPublishingMembership: true });
  };

  beforeAll(() => cleanup(sql));
  afterAll(async () => { await cleanup(sql); await sql.end(); });
  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.stubEnv("CHARGING_STARTS", CHARGING);
    await cleanup(sql);
    currentUserId = "itest_paid";
    await createUser(sql, currentUserId);
  });
  afterEach(() => { vi.useRealTimers(); vi.unstubAllEnvs(); });

  describe.each(["offer", "search"] as const)("%s", (kind) => {
    it("is free to post and edit before charging starts, up to the last second", async () => {
      setClock(BEFORE);
      const id = await createdId(await api.create(kind));
      setClock(LAST_FREE_SECOND);
      expect((await api.edit(kind, id, "edited")).status).toBe(200);
    });

    it("needs a membership to post from the first second of the charging day", async () => {
      setClock(FIRST_PAID_SECOND);
      await refused(await api.create(kind));
    });

    it("keeps a protected launch post live and editable after launch", async () => {
      setClock(BEFORE);
      const id = await createdId(await api.create(kind));
      setClock(LATER);
      expect(await status(kind, id)).toBe(liveStatus(kind));
      expect((await api.edit(kind, id, "edited")).status).toBe(200);
      expect(await status(kind, id)).toBe(liveStatus(kind));
    });

    it("lets a member post and edit while their membership is active", async () => {
      setClock(LATER);
      await giveMembership("2027-02-01T00:00:00Z", "2028-02-01T00:00:00Z");
      const id = await createdId(await api.create(kind));
      expect((await api.edit(kind, id, "edited")).status).toBe(200);
    });

    it("keeps a post live after the membership ends, but editing needs a renewal", async () => {
      setClock("2027-02-10T09:00:00+01:00");
      await giveMembership("2027-02-01T00:00:00Z", "2027-02-20T00:00:00Z");
      const id = await createdId(await api.create(kind));
      setClock(LATER);
      expect(await status(kind, id)).toBe(kind === "offer" ? "published" : "open");
      if (kind === "offer") {
        const { getListing } = await import("@/lib/listings");
        const listing = await getListing(id);
        expect(listing?.status).toBe("published");
        expect(listing?.pausedReason).toBeNull();
      }
      await refused(await api.edit(kind, id, "edited"));
      await giveMembership("2027-03-01T00:00:00Z", "2028-03-01T00:00:00Z");
      expect((await api.edit(kind, id, "edited")).status).toBe(200);
    });

    it("keeps grace-period edits live until the exact cutoff and restores the same post", async () => {
      const paidEnd = "2027-02-20T10:00:00.000Z";
      const graceEnd = "2027-02-27T10:00:00.000Z";
      setClock("2027-02-10T09:00:00Z");
      await giveMembership("2027-02-01T00:00:00Z", paidEnd);
      const id = await createdId(await api.create(kind));
      setClock(paidEnd);
      const { getDb } = await import("@/db");
      const { publicationEntitlement } = await import("@/lib/publication-entitlement");
      const { reconcileListingVisibility } = await import("@/lib/membership-visibility");
      await expect(publicationEntitlement(getDb(), currentUserId, new Date())).rejects.toThrow("paid membership");
      expect((await api.edit(kind, id, "Edited during grace")).status).toBe(200);
      expect(await reconcileListingVisibility(new Date("2027-02-27T09:59:59.999Z"))).toEqual([]);
      expect(await status(kind, id)).toBe(liveStatus(kind));
      expect(await reconcileListingVisibility(new Date(graceEnd))).toEqual([{ kind, id }]);
      expect(await status(kind, id)).toBe("paused");
      await giveMembership("2027-02-27T12:00:00Z", "2028-02-27T12:00:00Z");
      expect(await reconcileListingVisibility(new Date("2027-02-27T12:00:00Z"), currentUserId)).toEqual([{ kind, id }]);
      expect(await status(kind, id)).toBe(liveStatus(kind));
      expect(await sql`select id from listing_publication_entitlements where kind=${kind} and post_id=${id}`).toHaveLength(1);
    });

    it("never charges for taking a post down, but putting it back up needs a membership", async () => {
      setClock(BEFORE);
      const id = await createdId(await api.create(kind));
      setClock(LATER);
      expect((await api.set(kind, id, "fulfilled")).status).toBe(200);
      await refused(await api.set(kind, id, "live"));
      expect((await api.set(kind, id, "withdrawn")).status).toBe(200);
    });

    it("someone else's membership doesn't count", async () => {
      setClock(LATER);
      await createUser(sql, "itest_paid_other");
      await giveMembership("2027-02-01T00:00:00Z", "2028-02-01T00:00:00Z", "itest_paid_other");
      await refused(await api.create(kind));
    });
  });

  it("rejects a home offer if either required community confirmation is missing", async () => {
    const { POST } = await import("@/app/api/listings/route");
    const noPermission = await POST(jsonReq("POST", { ...offerBody(), authorisedToRent: undefined }));
    const notPersonal = await POST(jsonReq("POST", { ...offerBody(), personalHome: false }));
    for (const response of [noPermission, notPersonal]) {
      expect(response.status).toBe(400);
      expect(await response.json()).toMatchObject({ error: expect.stringContaining("allowed to rent or sublet") });
    }
  });

  it("requires photographs when publishing, saving or reactivating a Home Offer", async () => {
    setClock(BEFORE);
    const { POST } = await import("@/app/api/listings/route");
    const { PUT } = await import("@/app/api/listings/[id]/route");
    const { OFFER_PHOTO_REQUIRED } = await import("@/lib/photos");
    const empty = { ...offerBody(), photoKeys: [] };
    const missing = await POST(jsonReq("POST", empty));
    expect(missing.status).toBe(400);
    expect(await missing.json()).toMatchObject({ error: OFFER_PHOTO_REQUIRED });

    const one = await createdId(await api.create("offer"));
    const edit = await PUT(jsonReq("PUT", empty), params(one));
    expect(edit.status).toBe(400);
    expect(await edit.json()).toMatchObject({ error: OFFER_PHOTO_REQUIRED });

    const photos = [...offerBody().photoKeys, `uploads/${currentUserId}/00000000-0000-4000-8000-000000000002.jpg`];
    expect((await PUT(jsonReq("PUT", { ...offerBody(), photoKeys: photos }), params(one))).status).toBe(200);
    expect((await sql`select r2_key from listing_photos where listing_id = ${one} order by sort_order`).map(row => row.r2_key)).toEqual(photos);
    await sql`update listings set status = 'archived' where id = ${one}`;
    await sql`delete from listing_photos where listing_id = ${one}`;
    const reactivate = await api.set("offer", one, "live");
    expect(reactivate.status).toBe(400);
    expect(await reactivate.json()).toMatchObject({ error: OFFER_PHOTO_REQUIRED });
    expect(await status("offer", one)).toBe("archived");
  });

  it.each(["offer", "search"] as const)("checks Telegram when an edit reactivates an existing %s, but not for active edits", async (kind) => {
    setClock(BEFORE);
    const id = await createdId(await api.create(kind));
    checkTelegram.mockClear();
    expect((await api.edit(kind, id, "Active edit")).status).toBe(200);
    expect(checkTelegram).not.toHaveBeenCalled();
    expect((await api.set(kind, id, "withdrawn")).status).toBe(200);
    checkTelegram.mockRejectedValueOnce(new Error("Missing Telegram username"));
    expect((await api.edit(kind, id, "Reopen via edit")).ok).toBe(false);
    expect(await status(kind, id)).not.toBe(liveStatus(kind));
    expect(checkTelegram).toHaveBeenCalledTimes(1);
  });

  it("rejects new offers whose availability starts in the past", async () => {
    setClock(BEFORE);
    const { POST } = await import("@/app/api/listings/route");
    const make = (start: string) => POST(jsonReq("POST", { ...offerBody(), blocks: [{ start, end: checkOut }] }));
    expect((await make("2027-01-04")).status).toBe(400);
    expect((await make("2027-01-05")).status).toBe(200);
  });

  it("records a partial stay once and keeps both remaining ranges available", async () => {
    setClock(BEFORE);
    const id = await createdId(await api.create("offer"));
    const { PATCH } = await import("@/app/api/listings/[id]/route");
    const { getListing } = await import("@/lib/listings");
    const { toDayNumber } = await import("@/lib/dates");
    const book = (startsOn: string, endsOn: string) =>
      PATCH(jsonReq("PATCH", { status: "taken", guest: { kind: "outside" }, startsOn, endsOn }), params(id));

    const sameStay = await Promise.all([book("2027-05-01", "2027-05-10"), book("2027-05-01", "2027-05-10")]);
    expect(sameStay.map((response) => response.status).sort()).toEqual([200, 409]);
    expect((await getListing(id))?.blocks).toEqual([
      { startDay: toDayNumber(checkIn), endDay: toDayNumber("2027-05-01") },
      { startDay: toDayNumber("2027-05-10"), endDay: toDayNumber(checkOut) },
    ]);
    expect(await status("offer", id)).toBe("published");
    expect(await sql`SELECT starts_on, ends_on FROM stays WHERE listing_id = ${id}`).toEqual([
      { starts_on: toDayNumber("2027-05-01"), ends_on: toDayNumber("2027-05-10") },
    ]);
    expect((await book(checkIn, "2027-05-01")).status).toBe(200);
    expect((await book("2027-05-10", checkOut)).status).toBe(200);
    expect(await status("offer", id)).toBe("taken");
    expect((await api.set("offer", id, "live")).status).toBe(409);
  });

  it("requires paid publishing when the launch period is unconfigured", async () => {
    vi.stubEnv("CHARGING_STARTS", "");
    setClock(BEFORE);
    await refused(await api.create("offer"));
  });
});

// These tests isolate draft and publication rules from the external Telegram service.
vi.mock("@/lib/telegram-username", async importOriginal => ({
  ...await importOriginal<typeof import("../telegram-username")>(),
  requirePublishingTelegram: checkTelegram,
}));
