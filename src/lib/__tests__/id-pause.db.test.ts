/**
 * P0-C: while ID uploads are paused, no route issues an ID upload URL or
 * accepts a submission; existing documents are left alone; ordinary photo
 * uploads keep working; publishing follows ID_CHECK_REQUIRED_TO_PUBLISH.
 */
import { describe, it, expect, vi, beforeAll, afterAll, beforeEach, afterEach } from "vitest";
import { hasTestDatabase, testSql, createUser, cleanup } from "@/test/db-fixtures";

let currentUserId = "";
vi.mock("next/server", () => ({ after: () => {} }));
vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
vi.mock("@/lib/auth", () => ({
  getAuth: () => ({ api: { getSession: async () => (currentUserId ? { user: { id: currentUserId } } : null) } }),
}));

const post = (body: unknown) => new Request("http://localhost/api", {
  method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body),
});

describe.skipIf(!hasTestDatabase)("ID upload pause (database)", () => {
  const sql = hasTestDatabase ? testSql() : null!;
  beforeAll(() => cleanup(sql));
  afterAll(async () => { await cleanup(sql); await sql.end(); });
  beforeEach(async () => {
    await cleanup(sql);
    vi.stubEnv("R2_ACCOUNT_ID", "acc"); vi.stubEnv("R2_ACCESS_KEY_ID", "k"); vi.stubEnv("R2_SECRET_ACCESS_KEY", "s");
    vi.stubEnv("R2_BUCKET", "photos"); vi.stubEnv("R2_ID_BUCKET", "ids");
  });
  afterEach(() => vi.unstubAllEnvs());

  it("issues no ID upload URL and accepts no submission while paused (the default)", async () => {
    vi.stubEnv("ID_UPLOADS_PAUSED", "");
    await createUser(sql, "itest_id", { idCheckStatus: "none" });
    currentUserId = "itest_id";
    const upload = await import("@/app/api/photos/upload-url/route");
    const r = await upload.POST(post({ contentType: "image/jpeg", purpose: "id-check" }));
    expect(r.status).toBe(423);
    expect(JSON.stringify(await r.json())).not.toMatch(/X-Amz|r2\.cloudflarestorage/);
    const submit = await import("@/app/api/id-check/route");
    const s = await submit.POST(post({ docKey: "id-checks/00000000-0000-0000-0000-000000000000.jpg", selfieKey: "id-checks/00000000-0000-0000-0000-000000000001.jpg" }));
    expect(s.status).toBe(423);
    const [u] = await sql`SELECT id_check_status, id_doc_key FROM users WHERE id = 'itest_id'`;
    expect(u.id_check_status).toBe("none");
    expect(u.id_doc_key).toBeNull();
  });

  it("keeps ordinary profile and listing photo uploads working", async () => {
    await createUser(sql, "itest_id2");
    currentUserId = "itest_id2";
    const upload = await import("@/app/api/photos/upload-url/route");
    for (const purpose of ["avatar", "listing"]) {
      const r = await upload.POST(post({ contentType: "image/jpeg", purpose }));
      expect(r.status).toBe(200);
    }
  });

  it("leaves pending submissions in place for admins to finish", async () => {
    await createUser(sql, "itest_id3", { idCheckStatus: "submitted", idDocKey: "id-checks/a.jpg", idSelfieKey: "id-checks/b.jpg" });
    const [u] = await sql`SELECT id_check_status, id_doc_key FROM users WHERE id = 'itest_id3'`;
    expect(u.id_check_status).toBe("submitted");
    expect(u.id_doc_key).toBe("id-checks/a.jpg");
  });

  it("publishing still needs a checked ID unless ID_CHECK_REQUIRED_TO_PUBLISH=false", async () => {
    await createUser(sql, "itest_id4", { idCheckStatus: "none" });
    currentUserId = "itest_id4";
    const { requirePublisher, IdCheckRequiredError } = await import("@/lib/session");
    await expect(requirePublisher()).rejects.toBeInstanceOf(IdCheckRequiredError);
    vi.stubEnv("ID_CHECK_REQUIRED_TO_PUBLISH", "false");
    await expect(requirePublisher()).resolves.toMatchObject({ id: "itest_id4" });
  });

  it("reopens only with ID_UPLOADS_PAUSED=false", async () => {
    vi.stubEnv("ID_UPLOADS_PAUSED", "false");
    await createUser(sql, "itest_id5", { idCheckStatus: "none" });
    currentUserId = "itest_id5";
    const upload = await import("@/app/api/photos/upload-url/route");
    expect((await upload.POST(post({ contentType: "image/jpeg", purpose: "id-check" }))).status).toBe(200);
  });
});
