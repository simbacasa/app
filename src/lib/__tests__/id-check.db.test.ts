/**
 * SimbaCasa's own ID check, against the real database and real route
 * handlers. R2 and Telegram are faked by stubbing fetch.
 */
import { describe, it, expect, vi, beforeAll, afterAll, beforeEach, afterEach } from "vitest";
import { hasTestDatabase, testSql, createUser, createListing, cleanup } from "@/test/db-fixtures";

let currentUserId = "";
vi.mock("next/server", () => ({ after: () => {} }));
vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
vi.mock("@/lib/auth", () => ({
  getAuth: () => ({ api: { getSession: async () => (currentUserId ? { user: { id: currentUserId } } : null) } }),
}));

const post = (body: unknown) => new Request("http://localhost/api", {
  method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body),
});
const MB = 1024 * 1024;

/** Fake R2 (HEAD/DELETE on stored objects) and Telegram (records DMs). */
function fakeStorage() {
  const sizes = new Map<string, number>();
  const deleted: string[] = [];
  const dms: { chatId: unknown; text: string }[] = [];
  vi.stubGlobal("fetch", vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
    const request = url instanceof Request ? url : new Request(url, init);
    const href = request.url;
    if (href.startsWith("https://api.telegram.org/bot")) {
      const params = JSON.parse(await request.text());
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
    if (request.method === "DELETE") { deleted.push(key); sizes.delete(key); return new Response(null, { status: 204 }); }
    throw new Error(`unexpected ${request.method} ${href}`);
  }));
  return { sizes, deleted, dms };
}

describe.skipIf(!hasTestDatabase)("ID check (database)", () => {
  const sql = hasTestDatabase ? testSql() : null!;
  let r2: ReturnType<typeof fakeStorage>;
  beforeAll(() => cleanup(sql));
  afterAll(async () => { await cleanup(sql); await sql.end(); });
  beforeEach(async () => {
    await cleanup(sql);
    vi.stubEnv("R2_ACCOUNT_ID", "acc"); vi.stubEnv("R2_ACCESS_KEY_ID", "k"); vi.stubEnv("R2_SECRET_ACCESS_KEY", "s");
    vi.stubEnv("R2_BUCKET", "photos"); vi.stubEnv("R2_ID_BUCKET", "ids");
    vi.stubEnv("TELEGRAM_BOT_TOKEN", "123:fake");
    r2 = fakeStorage();
    await createUser(sql, "itest_id", { idCheckStatus: "none", telegramId: 880001 });
    currentUserId = "itest_id";
  });
  afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

  const uploadKey = async () => {
    const upload = await import("@/app/api/photos/upload-url/route");
    const r = await upload.POST(post({ contentType: "image/jpeg", purpose: "id-check" }));
    expect(r.status).toBe(200);
    const { key, uploadUrl } = await r.json();
    expect(uploadUrl).toContain("/ids/"); // the private bucket, never the photos one
    return key as string;
  };
  const submit = async (docKey: string, selfieKey: string) =>
    (await import("@/app/api/id-check/route")).POST(post({ docKey, selfieKey }));
  const status = async (id = "itest_id") =>
    (await sql`SELECT id_check_status, id_doc_key FROM users WHERE id = ${id}`)[0];

  it("issues upload keys that name the uploader, and accepts the uploader's own photos", async () => {
    const doc = await uploadKey();
    const selfie = await uploadKey();
    expect(doc.startsWith("id-checks/itest_id/")).toBe(true);
    r2.sizes.set(doc, 3 * MB); r2.sizes.set(selfie, 20 * MB);
    expect((await submit(doc, selfie)).status).toBe(200);
    expect(await status()).toMatchObject({ id_check_status: "submitted", id_doc_key: doc });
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
    r2.sizes.set(doc, MB); r2.sizes.set(selfie, 26 * MB);
    const r = await submit(doc, selfie);
    expect(r.status).toBe(409);
    expect((await r.json()).error).toMatch(/under 25 MB/);
    expect(r2.deleted.sort()).toEqual([doc, selfie].sort());
    expect((await status()).id_check_status).toBe("none");
  });

  it("logs each time an admin opens the waiting ID checks", async () => {
    await createUser(sql, "itest_admin", { isAdmin: true });
    await sql`UPDATE users SET id_check_status = 'submitted', id_doc_key = 'id-checks/itest_id/a.jpg',
      id_selfie_key = 'id-checks/itest_id/b.jpg', id_submitted_at = now() WHERE id = 'itest_id'`;
    const { pendingIdChecks } = await import("@/lib/id-check");
    const shown = await pendingIdChecks("itest_admin");
    expect(shown.map((s) => s.id)).toContain("itest_id");
    await pendingIdChecks("itest_admin");
    const views = await sql`SELECT admin_id FROM id_check_views WHERE subject_id = 'itest_id'`;
    expect(views).toHaveLength(2);
    expect(views[0].admin_id).toBe("itest_admin");
  });

  it("deletes photos nobody reviewed within 14 days, and tells the person", async () => {
    await createUser(sql, "itest_recent", { idCheckStatus: "none" });
    await sql`UPDATE users SET id_check_status = 'submitted', id_doc_key = 'id-checks/itest_id/a.jpg',
      id_selfie_key = 'id-checks/itest_id/b.jpg', id_submitted_at = now() - interval '15 days' WHERE id = 'itest_id'`;
    await sql`UPDATE users SET id_check_status = 'submitted', id_doc_key = 'id-checks/itest_recent/c.jpg',
      id_selfie_key = 'id-checks/itest_recent/d.jpg', id_submitted_at = now() - interval '13 days' WHERE id = 'itest_recent'`;
    const { expireUnreviewedIdChecks } = await import("@/lib/id-check");
    expect(await expireUnreviewedIdChecks()).toBe(1);
    expect(r2.deleted.sort()).toEqual(["id-checks/itest_id/a.jpg", "id-checks/itest_id/b.jpg"]);
    expect(await status()).toMatchObject({ id_check_status: "none", id_doc_key: null });
    expect((await status("itest_recent")).id_check_status).toBe("submitted");
    expect(r2.dms).toEqual([{ chatId: 880001, text: expect.stringMatching(/photos have been deleted/) }]);
  });

  it("contacting a host needs a checked ID", async () => {
    await createUser(sql, "itest_host");
    const listingId = await createListing(sql, "itest_host", "published");
    const contact = await import("@/app/api/listings/[id]/contact/route");
    const ask = () => contact.POST(post({}), { params: Promise.resolve({ id: String(listingId) }) });
    const refused = await ask();
    expect(refused.status).toBe(403);
    expect(await refused.json()).toMatchObject({ needsIdCheck: true });
    await sql`UPDATE users SET id_check_status = 'verified' WHERE id = 'itest_id'`;
    expect((await ask()).status).toBe(200);
  });

  it("publishing still needs a checked ID unless ID_CHECK_REQUIRED_TO_PUBLISH=false", async () => {
    const { requirePublisher, IdCheckRequiredError } = await import("@/lib/session");
    await expect(requirePublisher()).rejects.toBeInstanceOf(IdCheckRequiredError);
    vi.stubEnv("ID_CHECK_REQUIRED_TO_PUBLISH", "false");
    await expect(requirePublisher()).resolves.toMatchObject({ id: "itest_id" });
  });
});
