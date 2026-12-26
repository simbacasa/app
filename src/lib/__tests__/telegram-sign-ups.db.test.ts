import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, createListing, createRequest, createUser, hasTestDatabase, testSql } from "@/test/db-fixtures";
import { fakeTelegram } from "@/test/telegram-mock";

const mocks = vi.hoisted(() => ({ requireHqWrite: vi.fn(), requireHqFreshOwner: vi.fn() }));
vi.mock("@/lib/hq-session", () => mocks);

describe.skipIf(!hasTestDatabase)("HQ Telegram sign-ups (database)", () => {
  const db = hasTestDatabase ? testSql() : null!;
  const staff = "itest_tu_staff", tester = "itest_tu_tester", sample = "itest_tu_sample";
  const login = (id: string) => db`INSERT INTO accounts (id, account_id, provider_id, user_id, created_at, updated_at)
    VALUES (${id + "_login"}, ${id}, 'telegram', ${id}, now(), now())`;
  const post = async (target: string) => {
    const { POST } = await import("@/app/api/admin/members/route");
    return POST(new Request("https://hq.test/api/admin/members", {
      method: "POST", body: JSON.stringify({ action: "delete-telegram-sign-up", target }),
    }));
  };

  beforeEach(async () => {
    await cleanup(db);
    vi.stubEnv("VERCEL_ENV", "preview");
    vi.stubEnv("TELEGRAM_BOT_TOKEN", "123:fake");
    vi.stubEnv("TELEGRAM_GROUP_ID", "-100998");
    fakeTelegram();
    await createUser(db, staff);
    await db`INSERT INTO hq_accounts (user_id, email, role, password_hash) VALUES (${staff}, 'itest-tu@example.invalid', 'owner', 'unused')`;
    await login(staff);
    await createUser(db, tester, { telegramId: 90210 });
    await login(tester);
    await createUser(db, sample);
    mocks.requireHqWrite.mockResolvedValue({ id: staff, role: "owner" });
  });
  afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });
  afterAll(async () => { await cleanup(db); await db.end(); });

  it("lists people with their own login, not sample profiles or staff", async () => {
    await createListing(db, tester);
    await createRequest(db, tester);
    const { listTelegramSignUps } = await import("../telegram-sign-ups");
    const listed = (await listTelegramSignUps()).filter(user => user.id.startsWith("itest_tu_"));
    expect(listed).toEqual([expect.objectContaining({ id: tester, homes: 1, searches: 1, status: "Approved" })]);
  });

  it("deletes a tester completely, so the same Telegram account can sign up again", async () => {
    await createRequest(db, tester, "open");
    expect((await post(tester)).status).toBe(200);
    expect(await db`SELECT 1 FROM users WHERE id = ${tester}`).toHaveLength(0);
    expect(await db`SELECT 1 FROM accounts WHERE user_id = ${tester}`).toHaveLength(0);
    expect(await db`SELECT 1 FROM housing_requests WHERE seeker_id = ${tester}`).toHaveLength(0);
    await createUser(db, "itest_tu_again", { telegramId: 90210 });
    expect((await post(tester)).status).toBe(404);
  });

  it("protects staff and does nothing in production", async () => {
    expect((await post(staff)).status).toBe(403);
    vi.stubEnv("VERCEL_ENV", "production");
    expect((await post(tester)).status).toBe(400);
    expect(await db`SELECT 1 FROM users WHERE id IN (${staff}, ${tester})`).toHaveLength(2);
  });
});
