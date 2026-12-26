import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { cleanup, createUser, hasTestDatabase, testSql } from "@/test/db-fixtures";
import { fromDayNumber, todayInBerlin } from "@/lib/dates";

const owner = "itest_draft_owner";
const viewer = "itest_draft_viewer";
let currentUser = owner;

vi.mock("next/server", () => ({ after: () => {} }));
vi.mock("@/lib/session", async original => {
  const real = await original<typeof import("@/lib/session")>();
  const user = async () => {
    const { getDb } = await import("@/db");
    const { users } = await import("@/db/schema");
    const { eq } = await import("drizzle-orm");
    const [result] = await getDb().select().from(users).where(eq(users.id, currentUser));
    return result;
  };
  return { ...real, requireApprovedMember: user, requirePublisher: user };
});

function request(method: string, url: string, value?: unknown, key?: string) {
  return new Request(`http://localhost${url}`, {
    method,
    headers: { "Content-Type": "application/json", ...(key && { "Idempotency-Key": key }) },
    ...(value !== undefined && { body: JSON.stringify(value) }),
  });
}

describe.skipIf(!hasTestDatabase)("account drafts", () => {
  const sql = hasTestDatabase ? testSql() : null!;
  beforeAll(async () => {
    await cleanup(sql);
    await createUser(sql, owner);
    await createUser(sql, viewer);
    vi.stubEnv("CHARGING_STARTS", fromDayNumber(todayInBerlin() + 32));
  });
  afterAll(async () => { vi.unstubAllEnvs(); await cleanup(sql); await sql.end(); });

  it("keeps an incomplete draft private and preserves photographs and crop on reload", async () => {
    const { PUT, GET, DELETE } = await import("@/app/api/publishing/drafts/[id]/route");
    const id = crypto.randomUUID();
    const context = { params: Promise.resolve({ id }) };
    const url = `/api/publishing/drafts/${id}`;
    const key = `uploads/${owner}/${crypto.randomUUID()}.jpg`;
    const snapshot = { title: "Incomplete offer", photoKeys: [key], propertyDetails: { coverFraming: { x: 7, y: 30 } } };
    expect((await PUT(request("PUT", url, { version: 0, kind: "offer", snapshot }), context)).status).toBe(200);
    expect(await (await GET(request("GET", url), context)).json()).toMatchObject({ version: 1, snapshot });
    currentUser = viewer;
    try {
      expect((await GET(request("GET", url), context)).status).toBe(404);
      expect((await DELETE(request("DELETE", `${url}?version=1`), context)).status).toBe(409);
      expect((await PUT(request("PUT", url, { version: 1, kind: "offer", snapshot: {} }), context)).status).toBe(409);
      expect((await PUT(request("PUT", url, { version: 0, kind: "offer", snapshot }), {
        params: Promise.resolve({ id: crypto.randomUUID() }),
      })).status).toBe(400);
    } finally { currentUser = owner; }
  });

  it("counts a member's own unfinished drafts of both kinds, and drops deleted ones", async () => {
    const { accountDraftKinds, retireAccountDraft, saveAccountDraft } = await import("@/lib/account-drafts");
    const [home, search] = [crypto.randomUUID(), crypto.randomUUID()];
    expect(await accountDraftKinds(viewer)).toEqual([]);
    await saveAccountDraft(viewer, home, { kind: "offer", version: 0, snapshot: { title: "Unfinished" } });
    await saveAccountDraft(viewer, search, { kind: "search", version: 0, snapshot: {} });
    expect((await accountDraftKinds(viewer)).sort()).toEqual(["offer", "search"]);
    await retireAccountDraft(viewer, home, 1);
    expect(await accountDraftKinds(viewer)).toEqual(["search"]);
    await retireAccountDraft(viewer, search, 1);
    expect(await accountDraftKinds(viewer)).toEqual([]);
  });

  it("rejects stale changes and prevents a deleted draft from being recreated by a retry", async () => {
    const { saveAccountDraft, getAccountDraft, retireAccountDraft } = await import("@/lib/account-drafts");
    const id = crypto.randomUUID();
    const start = { kind: "search" as const, version: 0, snapshot: { note: "Quiet flat" } };
    expect(await saveAccountDraft(owner, id, start)).toEqual({ version: 1 });
    expect(await saveAccountDraft(owner, id, start)).toEqual({ version: 1 });
    const first = { ...start, version: 1, snapshot: { note: "First change" } };
    expect(await saveAccountDraft(owner, id, first)).toEqual({ version: 2 });
    expect(await saveAccountDraft(owner, id, { ...first, snapshot: { note: "Second change" } })).toBeNull();
    expect(await retireAccountDraft(owner, id, 1)).toBe(false);
    expect(await retireAccountDraft(owner, id, 2)).toBe(true);
    expect(await saveAccountDraft(owner, id, start)).toBeNull();
    expect(await getAccountDraft(owner, id)).toBeUndefined();
  });

  it("rolls back draft retirement when the publication transaction fails", async () => {
    const { consumePublicationDraft, saveAccountDraft, getAccountDraft } = await import("@/lib/account-drafts");
    const { withPostOwnerLock } = await import("@/lib/post-limits");
    const id = crypto.randomUUID();
    await saveAccountDraft(owner, id, { kind: "offer", version: 0, snapshot: { title: "Test rollback" } });
    await expect(withPostOwnerLock(owner, async tx => {
      await consumePublicationDraft(tx, owner, "offer", id, { accountDraft: { id, version: 1 } });
      throw new Error("Publication failed");
    })).rejects.toThrow("Publication failed");
    expect(await getAccountDraft(owner, id)).toMatchObject({ version: 1, snapshot: { title: "Test rollback" } });
  });

  it("retains a draft after validation fails and publishes it only once on retry", async () => {
    const { POST } = await import("@/app/api/requests/route");
    const { saveAccountDraft, getAccountDraft } = await import("@/lib/account-drafts");
    const id = crypto.randomUUID();
    await saveAccountDraft(owner, id, { kind: "search", version: 0, snapshot: { note: "Draft search" } });
    const accountDraft = { id, version: 1 };
    const body = {
      accountDraft, city: "Berlin", country: "DE", cityLat: 52.52, cityLng: 13.405,
      checkIn: fromDayNumber(todayInBerlin() + 20), checkOut: fromDayNumber(todayInBerlin() + 30),
      datesFlexible: false, areas: [], note: "Draft search", roomType: "either", guests: 1,
      withChildren: false, withPets: false, maxBudgetCents: null, budgetPeriod: "month",
      needsAnmeldung: false, flintaOnly: false,
    };
    const post = (value: unknown) => POST(request("POST", "/api/requests", value, id));
    expect((await post({ ...body, checkOut: "bad" })).status).toBe(400);
    expect(await getAccountDraft(owner, id)).toMatchObject({ version: 1 });
    const first = await post(body);
    expect(first.status).toBe(200);
    const result = await first.json();
    expect(result.created).toBe(true);
    expect(await getAccountDraft(owner, id)).toBeUndefined();
    expect(await (await post(body)).json()).toEqual({ id: result.id, created: false });
  });
});

// These tests isolate draft and publication rules from the external Telegram service.
vi.mock("@/lib/telegram-username", async importOriginal => ({
  ...await importOriginal<typeof import("../telegram-username")>(),
  requirePublishingTelegram: async () => {},
}));
