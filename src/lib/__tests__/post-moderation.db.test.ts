import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { cleanup, createListing, createRequest, createUser, hasTestDatabase, testSql } from "@/test/db-fixtures";
import { POST as adminAction } from "@/app/api/admin/route";
import { PATCH as editSearch } from "@/app/api/requests/[id]/route";
import { PATCH as editOffer } from "@/app/api/listings/[id]/route";
import { GET as listingPhoto } from "@/app/api/photos/listing/[...key]/route";
import { noticeGlobeCityActivity } from "@/lib/noticeglobe";
import { postModerationHistory } from "@/lib/post-moderation";
import { getActiveSearchForDetail, listMemberSearches } from "@/lib/requests";
import { reconcileListingVisibility } from "@/lib/membership-visibility";
import { todayInBerlin } from "@/lib/dates";

const owner = "itest_moderation_owner";
const viewer = "itest_moderation_viewer";
const city = { country: "DE", name: "Synthetic Moderation Town" };
const auth = vi.hoisted(() => ({ member: vi.fn(), hq: vi.fn(), photo: vi.fn() }));

vi.mock("next/server", async original => ({ ...await original<typeof import("next/server")>(), after: vi.fn() }));
vi.mock("@/lib/session", async original => ({
  ...await original<typeof import("@/lib/session")>(),
  requireApprovedMember: auth.member, requireUser: auth.member,
}));
vi.mock("@/lib/hq-session", () => ({
  requireHqWrite: auth.hq, hqCanWrite: () => true,
  recordHqAudit: vi.fn(), recordHqOutcome: vi.fn(), requireHqIdentityAccess: vi.fn(),
}));
vi.mock("@/lib/photos", async original => ({
  ...await original<typeof import("@/lib/photos")>(),
  readListingPhoto: auth.photo,
}));

const request = (body: object) => new Request("http://localhost", { method: "POST", body: JSON.stringify(body) });
const params = (id: number) => ({ params: Promise.resolve({ id: String(id) }) });
const photoKey = [ "uploads", owner, "12345678-1234-4234-8234-123456789abc.jpg" ];

describe.skipIf(!hasTestDatabase)("HQ listing moderation", () => {
  const db = hasTestDatabase ? testSql() : null!;
  let offer: number;
  let search: number;
  let reportId: number;
  beforeAll(async () => {
    await cleanup(db);
    await createUser(db, owner);
    await createUser(db, viewer);
    const [actor] = await db`select id from users where id=${owner}`;
    auth.member.mockResolvedValue(actor);
    auth.hq.mockResolvedValue({ id: "itest_hq_moderator", role: "owner" });
    offer = await createListing(db, owner, "published");
    search = await createRequest(db, owner, "open");
    await db`update listings set city=${city.name},launch_entitled=true where id=${offer}`;
    await db`update housing_requests set city=${city.name},launch_entitled=true where id=${search}`;
    await db`insert into listing_photos (listing_id,r2_key,sort_order,created_at)
      values (${offer},${photoKey.join("/")},0,${Date.now()})`;
    const [report] = await db<{ id: number }[]>`insert into reports (request_id,reporter_id,category,reason,created_at)
      values (${search},${viewer},'scam','Synthetic moderation example',${Date.now()}) returning id`;
    reportId = report.id;
  });
  afterAll(async () => { await cleanup(db); await db.end(); });

  it("requires authorised HQ staff and validates the category before hiding", async () => {
    const payload = { action: "hide", postKind: "offer", listingId: offer, reasonCode: "scam" };
    auth.hq.mockResolvedValueOnce({ role: "reviewer" });
    expect((await adminAction(request(payload))).status).toBe(403);
    expect((await adminAction(request({ ...payload, reasonCode: "other" }))).status).toBe(400);
    expect((await adminAction(request({ ...payload, reportId }))).status).toBe(409);
    expect(await noticeGlobeCityActivity(city)).toEqual({ homes: 1, searches: 1 });
  });

  it("hides both posts, records the report and audit, and blocks owner reactivation and public photo access", async () => {
    expect((await adminAction(request({ action: "hide", listingId: offer, reasonCode: "scam", notes: "Private synthetic notes" }))).status).toBe(200);
    expect((await adminAction(request({ action: "hide", postKind: "search", listingId: search, reasonCode: "unavailable", reportId }))).status).toBe(200);
    expect(await noticeGlobeCityActivity(city)).toEqual({ homes: 0, searches: 0 });
    expect(await getActiveSearchForDetail(search)).toBeNull();
    expect(await listMemberSearches({ location: "city:" + city.name })).toEqual([]);
    expect(await db`select status from reports where id=${reportId}`).toEqual([{ status: "actioned" }]);
    expect((await postModerationHistory("offer", offer))[0]).toMatchObject({
      actor_id: "itest_hq_moderator", details: { reason: "scam", notes: "Private synthetic notes", from: "published", to: "hidden" },
    });

    auth.member.mockResolvedValue({ id: owner, memberStatus: "member", idCheckStatus: "verified", onboardingCompletedAt: new Date() });
    expect((await editOffer(request({ status: "published" }), params(offer))).status).toBe(403);
    expect((await editSearch(request({ status: "open" }), params(search))).status).toBe(403);
    expect((await editSearch(request({ status: "closed" }), params(search))).status).toBe(403);
    expect((await editSearch(request({ operation: "restore", start: "2027-01-01", end: "2027-02-01" }), params(search))).status).toBe(403);
    await reconcileListingVisibility();
    expect(await noticeGlobeCityActivity(city)).toEqual({ homes: 0, searches: 0 });
    auth.member.mockResolvedValue({ id: viewer, memberStatus: "member", idCheckStatus: "verified", onboardingCompletedAt: new Date() });
    expect((await listingPhoto(request({}), { params: Promise.resolve({ key: photoKey }) })).status).toBe(404);
    expect(auth.photo).not.toHaveBeenCalled();
  });

  it("restores eligible posts and refuses to publish a hidden offer whose availability passed", async () => {
    const restore = { action: "unhide", listingId: offer, reason: "Reviewed the report" };
    await db`update availability_blocks set start_day=0,end_day=1 where listing_id=${offer}`;
    expect((await adminAction(request(restore))).status).toBe(409);
    expect(await noticeGlobeCityActivity(city)).toEqual({ homes: 0, searches: 0 });
    const today = todayInBerlin();
    await db`update availability_blocks set start_day=${today + 2},end_day=${today + 12} where listing_id=${offer}`;
    await db`insert into listing_publication_entitlements (user_id,kind,post_id,source)
      values (${owner},'offer',${offer},'paid')`;
    await db`update listings set launch_entitled=false where id=${offer}`;
    expect((await adminAction(request(restore))).status).toBe(409);
    await db`update listings set launch_entitled=true where id=${offer}`;
    expect((await adminAction(request(restore))).status).toBe(200);
    expect((await adminAction(request({ ...restore, postKind: "search", listingId: search }))).status).toBe(200);
    expect(await noticeGlobeCityActivity(city)).toEqual({ homes: 1, searches: 1 });
    expect((await postModerationHistory("search", search))[0].details).toMatchObject({ from: "hidden", to: "open" });
  });
});
