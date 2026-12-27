/**
 * SimbaCasa's own ID check, against the real database and real route
 * handlers. R2 and Telegram are faked by stubbing fetch.
 */
import { describe, it, expect, vi, beforeAll, afterAll, beforeEach, afterEach } from "vitest";
import { hasTestDatabase, testSql, createUser, createListing, createRequest, cleanup } from "@/test/db-fixtures";

let currentUserId = "";
// Administration only runs on HQ: an HQ staff session, separate from member sign-in.
let hqStaffId = "";
vi.mock("@/lib/hq-session", async (orig) => {
  const real = await orig<typeof import("@/lib/hq-session")>();
  const { UnauthorizedError } = await import("@/lib/session");
  return {
    ...real,
    requireHqAdmin: async () => {
      if (!hqStaffId) throw new UnauthorizedError();
      return { id: hqStaffId, email: "staff@example.invalid", role: "owner", lane: "oidc" };
    },
    requireHqIdentityAccess: () => {},
  };
});
vi.mock("next/server", () => ({ after: () => {} }));
vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ headers: async () => new Headers({ host: "localhost" }) }));
vi.mock("@/lib/auth", () => ({
  getSessionAuth: () => ({ api: { getSession: async () => (currentUserId ? { user: { id: currentUserId } } : null) } }),
}));

const post = (body: unknown) => new Request("http://localhost/api", {
  method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body),
});
const MB = 1024 * 1024;

/** Fake R2 (HEAD/DELETE on stored objects) and Telegram (records DMs). */
function fakeStorage() {
  const sizes = new Map<string, number>();
  const deleted: string[] = [];
  const failDeletion = new Set<string>();
  const dms: { chatId: unknown; text: string }[] = [];
  const group = { status: "left", unavailable: false };
  vi.stubGlobal("fetch", vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
    const request = url instanceof Request ? url : new Request(url, init);
    const href = request.url;
    if (href.startsWith("https://api.telegram.org/bot")) {
      const params = JSON.parse(await request.text());
      if (href.endsWith("/getMe")) return Response.json({ ok: true, result: { id: 33 } });
      if (href.endsWith("/getChatMember")) {
        if (group.unavailable) return new Response(null, { status: 503 });
        return Response.json({ ok: true, result: { status: params.user_id === 33 ? "administrator" : group.status } });
      }
      if (href.endsWith("/sendMessage")) dms.push({ chatId: params.chat_id, text: params.text });
      return Response.json({ ok: true, result: { message_id: 1 } });
    }
    if (!href.includes(".r2.cloudflarestorage.com/ids/")) throw new Error(`unexpected fetch ${href}`);
    const key = new URL(href).pathname.replace(/^\/ids\//, "");
    if (request.method === "HEAD") {
      const size = sizes.get(key);
      return size === undefined ? new Response(null, { status: 404 })
        : new Response(null, { status: 200, headers: { "content-length": String(size) } });
    }
    if (request.method === "GET") {
      return sizes.has(key)
        ? new Response("mock image", { headers: { "content-type": "image/jpeg" } })
        : new Response(null, { status: 404 });
    }
    if (request.method === "DELETE") {
      if (failDeletion.has(key)) return new Response(null, { status: 403 });
      deleted.push(key); sizes.delete(key);
      return new Response(null, { status: 204 });
    }
    throw new Error(`unexpected ${request.method} ${href}`);
  }));
  return { sizes, deleted, dms, failDeletion, group };
}

describe.skipIf(!hasTestDatabase)("ID check (database)", () => {
  const sql = hasTestDatabase ? testSql() : null!;
  let r2: ReturnType<typeof fakeStorage>;
  beforeAll(() => cleanup(sql));
  afterAll(async () => { await cleanup(sql); await sql.end(); });
  beforeEach(async () => {
    await cleanup(sql);
    vi.stubEnv("BETTER_AUTH_URL", "http://localhost");
    vi.stubEnv("HQ_SYNTHETIC_TEST", "false");
    vi.stubEnv("R2_ACCOUNT_ID", "acc"); vi.stubEnv("R2_ACCESS_KEY_ID", "k"); vi.stubEnv("R2_SECRET_ACCESS_KEY", "s");
    vi.stubEnv("R2_BUCKET", "photos"); vi.stubEnv("R2_ID_BUCKET", "ids");
    vi.stubEnv("TELEGRAM_BOT_TOKEN", "123:fake");
    r2 = fakeStorage();
    await createUser(sql, "itest_id", { idCheckStatus: "none", telegramId: 880001 });
    currentUserId = "itest_id";
  });
  afterEach(() => { hqStaffId = ""; vi.useRealTimers(); vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

  const uploadKey = async () => {
    const upload = await import("@/app/api/photos/upload-url/route");
    const r = await upload.POST(post({ contentType: "image/jpeg", purpose: "id-check" }));
    expect(r.status).toBe(200);
    const { key, uploadUrl } = await r.json();
    expect(uploadUrl).toContain("/ids/"); // the private bucket, never the photos one
    return key as string;
  };
  const submit = async (docKey: string, selfieKey: string, next?: string) =>
    (await import("@/app/api/id-check/route")).POST(post({ docKey, selfieKey, next }));
  const status = async (id = "itest_id") =>
    (await sql`SELECT id_check_status, id_doc_key FROM users WHERE id = ${id}`)[0];

  it("issues upload keys that name the uploader, and accepts the uploader's own photos", async () => {
    const doc = await uploadKey();
    const selfie = await uploadKey();
    expect(doc.startsWith("id-checks/itest_id/")).toBe(true);
    r2.sizes.set(doc, MB); r2.sizes.set(selfie, 5 * MB);
    expect((await submit(doc, selfie)).status).toBe(200);
    expect(await status()).toMatchObject({ id_check_status: "submitted", id_doc_key: doc });
  });

  it.each([
    "2027-01-11T22:59:59Z",
    "2027-01-11T23:00:00Z",
  ])("allows activation without a contribution for submissions on either side of the publishing cutoff %s", async (submitted) => {
    vi.stubEnv("CHARGING_STARTS", "2027-01-12");
    await createUser(sql, "itest_waiver_hq", { isAdmin: true });
    await sql`UPDATE users SET member_status='pending', community_activation_required=true, account_email_required=true,
      account_email_verified_at=now(), community_entry_source='telegram' WHERE id='itest_id'`;
    const doc = await uploadKey();
    const selfie = await uploadKey();
    r2.sizes.set(doc, MB);
    r2.sizes.set(selfie, MB);
    vi.setSystemTime(new Date(submitted));
    expect((await submit(doc, selfie)).status).toBe(200);
    vi.setSystemTime(new Date("2027-01-15T10:00:00Z"));
    const { reviewIdCheck } = await import("@/lib/id-check");
    expect(await reviewIdCheck("itest_id", "verified", "itest_waiver_hq", "pending")).toBe(true);
    const [row] = await sql`SELECT join_requested_at, community_launch_waived_at, community_activated_at FROM users WHERE id='itest_id'`;
    expect(row.join_requested_at).toEqual(new Date(submitted));
    expect(row.community_launch_waived_at).toBeNull();
    expect(row.community_activated_at).toBeNull();
    const { activateWaivedCommunityAccount } = await import("@/lib/community-joining");
    expect(await activateWaivedCommunityAccount("itest_id")).toBe(true);
  });

  it.each([false, true])("supports parallel email confirmation (email first: %s)", async emailFirst => {
    vi.stubEnv("CHARGING_STARTS", "2027-01-12");
    vi.setSystemTime(new Date("2026-12-16T12:00:00Z"));
    await createUser(sql, "itest_parallel_hq", { isAdmin: true });
    await sql`UPDATE users SET member_status='pending', community_activation_required=true, account_email_required=true,
      account_email_verified_at=null, community_entry_source='telegram' WHERE id='itest_id'`;
    const doc = await uploadKey();
    const selfie = await uploadKey();
    r2.sizes.set(doc, MB);
    r2.sizes.set(selfie, MB);
    expect((await submit(doc, selfie)).status).toBe(200);
    const { requestAccountEmail, verifyAccountEmail } = await import("@/lib/account-email");
    const { currentUser, requireActivatedMember, requireMarketplaceContact, requirePublisher } = await import("@/lib/session");
    const { onboardingReady } = await import("@/lib/onboarding-progress");
    const { reviewIdCheck } = await import("@/lib/id-check");
    const challenge = await requestAccountEmail("itest_id", "synthetic-onboarding@example.com");
    if (challenge.status !== "send") throw new Error("Expected a synthetic email challenge");
    if (emailFirst) expect(await verifyAccountEmail(challenge.token)).toBe(true);
    await expect(requireActivatedMember()).rejects.toThrow();
    await expect(requireMarketplaceContact()).rejects.toThrow();
    await expect(requirePublisher()).rejects.toThrow();
    expect(await reviewIdCheck("itest_id", "verified", "itest_parallel_hq", "pending")).toBe(true);
    if (!emailFirst) {
      expect(onboardingReady((await currentUser())!)).toBe(false);
      await expect(requireActivatedMember()).rejects.toThrow();
      expect(await verifyAccountEmail(challenge.token)).toBe(true);
    }
    expect(onboardingReady((await currentUser())!)).toBe(false);
    const { activateWaivedCommunityAccount } = await import("@/lib/community-joining");
    expect(await activateWaivedCommunityAccount("itest_id")).toBe(true);
    await expect(requireActivatedMember()).resolves.toMatchObject({ id: "itest_id" });
    expect(await verifyAccountEmail(challenge.token)).toBe(false);
  });

  it.each([
    ["invitation", "email-first"], ["invitation", "hq-first"], ["invitation", "rejected"],
    ["telegram", "email-first"], ["telegram", "hq-first"], ["telegram", "rejected"],
  ] as const)("runs the %s journey with a synthetic Telegram session (%s)", async (route, order) => {
    vi.stubEnv("TELEGRAM_GROUP_ID", "-101234");
    vi.stubEnv("CHARGING_STARTS", "2027-01-12");
    vi.setSystemTime(new Date("2026-12-16T12:00:00Z"));
    await createUser(sql, "itest_flow_inviter", { isAdmin: true });
    await sql`update users set invite_code='itest-flow-invite' where id='itest_flow_inviter'`;
    await sql`update users set member_status='pending', community_activation_required=true, account_email_required=true,
      account_email_verified_at=null, community_entry_source=null, onboarding_profile_at=null,
      house_rules_accepted_at=null where id='itest_id'`;
    const join = await import("@/app/api/join/route");
    const { currentUser, requireActivatedMember, requireMarketplaceContact, requirePublisher } = await import("@/lib/session");
    const { requestAccountEmail, verifyAccountEmail } = await import("@/lib/account-email");
    const { reviewIdCheck } = await import("@/lib/id-check");
    const { reviewJoinRequest } = await import("@/lib/invites");
    const data = { step:"application", motivation:"A synthetic application", email:"test-invitation-journey@example.com", accepted:true };
    currentUserId = "";
    expect((await join.POST(post({ ...data, code:"itest-flow-invite" }))).status).toBe(401);
    currentUserId = "itest_id"; // The auth mock represents a completed Telegram exchange.
    expect((await join.POST(post({ ...data, code:null }))).status).toBe(409);
    r2.group.unavailable = true;
    const unavailable = await join.POST(post({ ...data, code:null }));
    expect(unavailable.status).toBe(503);
    expect(await unavailable.json()).toMatchObject({ code: "telegram-unavailable" });
    r2.group.unavailable = false;
    await sql`update users set invitations_disabled=true where id='itest_flow_inviter'`;
    expect((await join.POST(post({ ...data, code:"itest-flow-invite" }))).status).toBe(409);
    await sql`update users set invitations_disabled=false where id='itest_flow_inviter'`;
    r2.group.status = route === "telegram" || order === "hq-first" ? "member" : "left";
    expect((await join.POST(post({ ...data, code:route === "invitation" ? "itest-flow-invite" : null }))).status).toBe(200);
    expect(await currentUser()).toMatchObject({
      communityEntrySource: route,
      invitedById: route === "invitation" ? "itest_flow_inviter" : null,
    });
    expect((await currentUser())?.joinRequestedAt).toBeNull();
    expect((await join.POST(post({ ...data, code:null }))).status).toBe(200);
    const doc=await uploadKey(), selfie=await uploadKey();
    expect((await submit(doc,selfie)).status).toBe(409);
    r2.sizes.set(doc,MB); r2.sizes.set(selfie,MB);
    expect((await submit(doc,selfie)).status).toBe(200);
    const submitted=(await currentUser())?.idSubmittedAt;
    expect((await submit(doc,selfie)).status).toBe(200);
    expect((await currentUser())?.idSubmittedAt).toEqual(submitted);
    await expect(requireActivatedMember()).rejects.toThrow();
    await expect(requireMarketplaceContact()).rejects.toThrow();
    await expect(requirePublisher()).rejects.toThrow();
    expect(await verifyAccountEmail("x".repeat(43))).toBe(false);
    if(order==="rejected") {
      expect(await reviewJoinRequest("itest_id","rejected","itest_flow_inviter")).toBe(true);
      await expect(requireActivatedMember()).rejects.toThrow();
      expect((await join.POST(post({ ...data, code:"itest-flow-invite" }))).status).toBe(409);
      return;
    }
    vi.setSystemTime(new Date("2026-12-16T12:02:00Z"));
    const challenge=await requestAccountEmail("itest_id",data.email);
    if(challenge.status!=="send") throw new Error("Missing synthetic challenge");
    if(order==="email-first") {
      expect(await verifyAccountEmail(challenge.token)).toBe(true);
      await expect(requireActivatedMember()).rejects.toThrow();
    }
    expect(await reviewIdCheck("itest_id","verified","itest_flow_inviter","pending")).toBe(true);
    if(order==="hq-first") {
      await expect(requireActivatedMember()).rejects.toThrow();
      expect(await verifyAccountEmail(challenge.token)).toBe(true);
    }
    await expect(requireActivatedMember()).rejects.toThrow();
    const { activateWaivedCommunityAccount } = await import("@/lib/community-joining");
    expect(await activateWaivedCommunityAccount("itest_id")).toBe(true);
    r2.group.status = "left";
    await expect(requireActivatedMember()).resolves.toMatchObject({ id:"itest_id" });
    await expect(requireMarketplaceContact()).resolves.toMatchObject({ id:"itest_id" });
    expect(await verifyAccountEmail(challenge.token)).toBe(false);
    expect(r2.deleted).toEqual(expect.arrayContaining([doc,selfie]));
  });

  it("retains the original action and completes onboarding on approval", async () => {
    const doc = await uploadKey();
    const selfie = await uploadKey();
    r2.sizes.set(doc, MB);
    r2.sizes.set(selfie, MB);
    const next = "/requests/new?city=Lisbon&guests=2";
    expect((await submit(doc, selfie, next)).status).toBe(200);
    expect((await submit(doc, selfie)).status).toBe(200);
    await createUser(sql, "itest_admin", { isAdmin: true });
    const { reviewIdCheck } = await import("@/lib/id-check");
    expect(await reviewIdCheck("itest_id", "verified", "itest_admin")).toBe(true);
    const [person] = await sql`
      SELECT id_check_status, id_doc_key, id_selfie_key, onboarding_return_path, onboarding_completed_at
      FROM users WHERE id = 'itest_id'
    `;
    expect(person).toMatchObject({
      id_check_status: "verified", id_doc_key: null, id_selfie_key: null,
      onboarding_return_path: next, onboarding_completed_at: expect.any(Date),
    });
  });

  it("lets an invited applicant submit before approval and admits them through the ID review", async () => {
    await createUser(sql, "itest_inviter");
    await createUser(sql, "itest_admin", { isAdmin: true });
    await sql`UPDATE users SET member_status = 'pending', invited_by_id = 'itest_inviter' WHERE id = 'itest_id'`;
    const doc = await uploadKey();
    const selfie = await uploadKey();
    r2.sizes.set(doc, MB);
    r2.sizes.set(selfie, MB);
    expect((await submit(doc, selfie)).status).toBe(200);
    const { pendingJoinRequests } = await import("@/lib/members");
    expect(await pendingJoinRequests()).toEqual([]);
    const { reviewJoinRequest } = await import("@/lib/invites");
    expect(await reviewJoinRequest("itest_id", "member", "itest_admin")).toBe(false);
    const { reviewIdCheck } = await import("@/lib/id-check");
    expect(await reviewIdCheck("itest_id", "verified", "itest_admin")).toBe(true);
    const [person] = await sql`
      SELECT member_status, id_check_status, onboarding_completed_at FROM users WHERE id = 'itest_id'
    `;
    expect(person).toMatchObject({
      member_status: "member", id_check_status: "verified", onboarding_completed_at: expect.any(Date),
    });
  });

  it("refuses someone else's photos", async () => {
    await createUser(sql, "itest_other", { idCheckStatus: "none" });
    currentUserId = "itest_other";
    const theirs = [await uploadKey(), await uploadKey()];
    theirs.forEach((k) => r2.sizes.set(k, MB));
    currentUserId = "itest_id";
    expect((await submit(theirs[0], theirs[1])).status).toBe(409);
    expect((await status()).id_check_status).toBe("none");
  });

  it("refuses photos that were never uploaded, and very large ones (deleting them)", async () => {
    const doc = await uploadKey();
    const selfie = await uploadKey();
    expect((await submit(doc, selfie)).status).toBe(409);
    r2.sizes.set(doc, 8 * MB); r2.sizes.set(selfie, 10 * MB + 1);
    const r = await submit(doc, selfie);
    expect(r.status).toBe(409);
    expect((await r.json()).error).toMatch(/10 MB or smaller/);
    expect(r2.deleted.sort()).toEqual([doc, selfie].sort());
    expect((await status()).id_check_status).toBe("none");
  });

  it("hides expired evidence immediately and queues its deletion without rejecting the application", async () => {
    const [doc, selfie] = [await uploadKey(), await uploadKey()];
    r2.sizes.set(doc, MB);
    r2.sizes.set(selfie, MB);
    expect((await submit(doc, selfie)).status).toBe(200);
    await sql`UPDATE users SET id_submitted_at = now() - interval '7 days 1 minute' WHERE id = 'itest_id'`;
    await createUser(sql, "itest_admin", { isAdmin: true });
    const { expirePendingIdentityEvidence, pendingIdChecks, readPendingIdPhoto, reviewIdCheck } = await import("@/lib/id-check");
    expect((await pendingIdChecks()).map(p => p.id)).not.toContain("itest_id");
    expect(await readPendingIdPhoto("itest_admin", "itest_id", "doc")).toBeNull();
    expect(await reviewIdCheck("itest_id", "verified", "itest_admin")).toBe(false);
    expect(await expirePendingIdentityEvidence()).toBe(1);
    expect(await expirePendingIdentityEvidence()).toBe(0);
    expect(await status()).toMatchObject({ id_check_status: "none", id_doc_key: null });
    const { retryApplicationNews } = await import("@/lib/bot");
    r2.dms.length = 0;
    await retryApplicationNews();
    await retryApplicationNews();
    expect(r2.dms.map(dm => dm.text)).toEqual([expect.stringContaining("we didn't get to your ID photos in time")]);
    await (await import("@/lib/account-deletion")).processDeletionCleanup();
    expect(r2.deleted.sort()).toEqual([doc, selfie].sort());
  });

  it("withdraws only the signed-in person's pending evidence and exposes overdue failures to HQ", async () => {
    const [doc, selfie] = [await uploadKey(), await uploadKey()];
    r2.sizes.set(doc, MB);
    r2.sizes.set(selfie, MB);
    r2.failDeletion.add(doc);
    expect((await submit(doc, selfie)).status).toBe(200);
    const route = await import("@/app/api/id-check/withdraw/route");
    const withdraw = (origin: string) => route.POST(new Request("http://localhost/api/id-check/withdraw", {
      method: "POST", headers: { origin }, body: new URLSearchParams({ lang: "de" }),
    }));
    expect((await withdraw("https://elsewhere.example")).status).toBe(403);
    expect((await withdraw("http://localhost")).headers.get("location")).toBe("http://localhost/verify?lang=de");
    expect(await status()).toMatchObject({ id_check_status: "none", id_doc_key: null });
    expect(r2.deleted).toEqual([selfie]);
    const { overdueIdentityCleanupCount } = await import("@/lib/id-check");
    expect(await overdueIdentityCleanupCount(new Date(Date.now() + 25 * 60 * 60 * 1000))).toBeGreaterThan(0);
    r2.failDeletion.clear();
    await (await import("@/lib/account-deletion")).processDeletionCleanup();
    expect(r2.deleted).toContain(doc);
  });

  it("warns HQ about a Stripe deletion after its four days, or after one day if Stripe never accepted it", async () => {
    const { overdueIdentityCleanupCount } = await import("@/lib/id-check");
    const created = new Date("2026-12-01T12:00:00Z");
    const after = (hours: number) => new Date(created.getTime() + hours * 60 * 60 * 1000);
    const [accepted, unanswered] = ["itest_stripe:accepted", "itest_stripe:unanswered"];
    const counts = () => Promise.all([23, 25, 96, 98].map(hours => overdueIdentityCleanupCount(after(hours))));
    const before = await counts();
    try {
      await sql`INSERT INTO deletion_cleanup (kind, ref, created_at, provider_requested_at)
        VALUES ('stripe_identity_sandbox', ${accepted}, ${created}, ${after(1)})`;
      expect((await counts()).map((total, i) => total - before[i])).toEqual([0, 0, 0, 1]);
      await sql`INSERT INTO deletion_cleanup (kind, ref, created_at) VALUES ('stripe_identity_sandbox', ${unanswered}, ${created})`;
      expect((await counts()).map((total, i) => total - before[i])).toEqual([0, 1, 1, 2]);
    } finally {
      await sql`DELETE FROM deletion_cleanup WHERE ref IN (${accepted}, ${unanswered})`;
    }
  });

  it("keeps a saved verification decision and retries only the image that failed to delete", async () => {
    const [doc, selfie] = [await uploadKey(), await uploadKey()];
    r2.sizes.set(doc, MB);
    r2.sizes.set(selfie, MB);
    r2.failDeletion.add(doc);
    expect((await submit(doc, selfie)).status).toBe(200);
    await createUser(sql, "itest_admin", { isAdmin: true });
    const { reviewIdCheck } = await import("@/lib/id-check");
    expect(await reviewIdCheck("itest_id", "rejected", "itest_admin")).toBe(true);
    expect(await status()).toMatchObject({ id_check_status: "rejected", id_doc_key: null });
    expect(r2.deleted).toEqual([selfie]);
    const [pending] = await sql`SELECT id, last_error FROM deletion_cleanup WHERE ref = ${doc} AND done_at IS NULL`;
    expect(pending.last_error).toBe("Identity photo deletion failed.");
    r2.failDeletion.clear();
    const { processDeletionCleanup } = await import("@/lib/account-deletion");
    expect(await processDeletionCleanup([pending.id])).toEqual({ done: 1, failed: 0 });
    expect(await sql`SELECT ref FROM deletion_cleanup WHERE id = ${pending.id}`).toEqual([{ ref: "" }]);
  });

  it("rejects uploads and submissions when the private bucket is absent or points to listing photos", async () => {
    const { POST: createUpload } = await import("@/app/api/photos/upload-url/route");
    for (const idBucket of ["", "photos"]) {
      vi.stubEnv("R2_ID_BUCKET", idBucket);
      const upload = await createUpload(post({ purpose: "id-check", contentType: "image/jpeg" }));
      expect(upload.status).toBe(503);
      expect(await upload.json()).toEqual({ error: "ID upload isn't available right now." });
      expect((await submit("unused", "unused")).status).toBe(503);
    }
    expect(fetch).not.toHaveBeenCalled();
  });

  it("reads private photos only through the logged admin route", async () => {
    const [doc, selfie] = [await uploadKey(), await uploadKey()];
    r2.sizes.set(doc, MB);
    r2.sizes.set(selfie, MB);
    expect((await submit(doc, selfie)).status).toBe(200);
    await createUser(sql, "itest_admin", { isAdmin: true });
    const { pendingIdChecks } = await import("@/lib/id-check");
    const [shown] = await pendingIdChecks();
    expect(shown).toMatchObject({
      id: "itest_id", docUrl: "/api/admin/id-photos/itest_id/doc",
      selfieUrl: "/api/admin/id-photos/itest_id/selfie",
    });
    const { GET } = await import("@/app/api/admin/id-photos/[userId]/[slot]/route");
    const open = (slot: string) => GET(new Request(`http://localhost/api/admin/id-photos/itest_id/${slot}`), {
      params: Promise.resolve({ userId: "itest_id", slot }),
    });
    // A member session never opens ID photos, not even with the old admin flag.
    expect((await open("doc")).status).toBe(401);
    currentUserId = "itest_admin";
    expect((await open("doc")).status).toBe(401);
    currentUserId = "";
    expect((await open("doc")).status).toBe(401);
    expect(await sql`SELECT id FROM id_check_views`).toHaveLength(0);

    hqStaffId = "itest_admin";
    for (const slot of ["doc", "selfie"]) {
      const photo = await open(slot);
      expect(photo.status).toBe(200);
      expect(photo.headers.get("location")).toBeNull();
      expect(photo.headers.get("cache-control")).toBe("private, no-store");
      expect(await photo.text()).toBe("mock image");
    }
    const views = await sql`SELECT admin_id FROM id_check_views WHERE subject_id = 'itest_id'`;
    expect(views).toHaveLength(2);
    expect(views.every(({ admin_id }) => admin_id === "itest_admin")).toBe(true);
    await sql`UPDATE users SET id_check_status = 'verified' WHERE id = 'itest_id'`;
    expect((await open("doc")).status).toBe(404);
    hqStaffId = "";
  });

  it("contacting a host needs a checked ID", async () => {
    await createUser(sql, "itest_host");
    const listingId = await createListing(sql, "itest_host", "published");
    const contact = await import("@/app/api/listings/[id]/contact/route");
    const ask = () => contact.POST(post({}), { params: Promise.resolve({ id: String(listingId) }) });
    const refused = await ask();
    expect(refused.status).toBe(403);
    expect(await refused.json()).toMatchObject({ needsIdCheck: true });
    await sql`UPDATE users SET id_check_status = 'verified', telegram_handle = NULL WHERE id = 'itest_id'`;
    expect((await ask()).status).toBe(200);
  });

  it("requires verification to contact a seeker and logs the search reveal", async () => {
    await createUser(sql, "itest_seeker", { handle: "@itest_seeker" });
    const id = await createRequest(sql, "itest_seeker", "open");
    const { POST } = await import("@/app/api/requests/[id]/contact/route");
    const ask = () => POST(post({}), { params: Promise.resolve({ id: String(id) }) });
    expect((await ask()).status).toBe(403);
    await sql`UPDATE users SET id_check_status = 'verified' WHERE id = 'itest_id'`;
    const response = await ask();
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ channels: [{ url: "https://t.me/itest_seeker" }] });
    const [reveal] = await sql`SELECT listing_id, request_id FROM contact_reveals WHERE viewer_id = 'itest_id'`;
    expect(reveal).toEqual({ listing_id: null, request_id: id });
  });

  it("contact uses the saved username when Telegram cannot confirm it, and drops a removed one", async () => {
    await sql`UPDATE users SET id_check_status = 'verified' WHERE id = 'itest_id'`;
    await createUser(sql, "itest_host", { telegramId: 880002, handle: "@itest_saved" });
    const id = await createListing(sql, "itest_host", "published");
    const { POST } = await import("@/app/api/listings/[id]/contact/route");
    const ask = () => POST(post({}), { params: Promise.resolve({ id: String(id) }) });
    vi.stubGlobal("fetch", vi.fn(async () => new Response(null, { status: 503 })));
    const saved = await ask();
    expect(saved.status).toBe(200);
    expect(await saved.json()).toMatchObject({ channels: [{ url: "https://t.me/itest_saved" }] });
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ ok: true, result: { id: 880002, type: "private" } })));
    expect((await ask()).status).toBe(409);
  });

  it("publishing still needs a checked ID unless ID_CHECK_REQUIRED_TO_PUBLISH=false", async () => {
    const { requirePublisher, IdCheckRequiredError } = await import("@/lib/session");
    await expect(requirePublisher()).rejects.toBeInstanceOf(IdCheckRequiredError);
    vi.stubEnv("ID_CHECK_REQUIRED_TO_PUBLISH", "false");
    await expect(requirePublisher()).resolves.toMatchObject({ id: "itest_id" });
  });
});
