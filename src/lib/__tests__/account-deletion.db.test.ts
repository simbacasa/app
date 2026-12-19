/**
 * P0-G: deleting an account removes the member's posts from discovery and
 * the group, deletes their stored files, keeps moderation records
 * anonymised, and retries anything that failed. Isolated fixtures; Telegram
 * and R2 are fakes.
 */
import { describe, it, expect, vi, beforeAll, afterAll, beforeEach, afterEach } from "vitest";
import { hasTestDatabase, testSql, createUser, createListing, createRequest, cleanup } from "@/test/db-fixtures";
import { fakeTelegram } from "@/test/telegram-mock";

const GROUP = "-100998";
const BASE = "https://photos.test.invalid";

describe.skipIf(!hasTestDatabase)("account deletion (database, fake Telegram + R2)", () => {
  const sql = hasTestDatabase ? testSql() : null!;
  let tg: ReturnType<typeof fakeTelegram>;

  beforeAll(() => cleanup(sql));
  afterAll(async () => { await cleanup(sql); await sql.end(); });
  beforeEach(async () => {
    await cleanup(sql);
    await sql`DELETE FROM deletion_cleanup`;
    for (const [k, v] of Object.entries({
      TELEGRAM_BOT_TOKEN: "123:fake", TELEGRAM_GROUP_ID: GROUP, R2_ACCOUNT_ID: "acc", R2_ACCESS_KEY_ID: "k",
      R2_SECRET_ACCESS_KEY: "s", R2_BUCKET: "photos-bucket", R2_ID_BUCKET: "id-bucket", NEXT_PUBLIC_PHOTOS_BASE_URL: BASE,
    })) vi.stubEnv(k, v);
    tg = fakeTelegram();
  });
  afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

  async function member() {
    await createUser(sql, "itest_del", {
      telegramId: 555001, image: `${BASE}/avatars/abc.jpg`,
      idCheckStatus: "verified", idDocKey: "id-checks/doc.jpg", idSelfieKey: "id-checks/selfie.jpg",
    });
    await createUser(sql, "itest_other", { isAdmin: true });
    const offer = await createListing(sql, "itest_del", "published", "Room to delete");
    const archived = await createListing(sql, "itest_del", "archived");
    await sql`INSERT INTO listing_photos (listing_id, r2_key, sort_order, created_at)
      VALUES (${offer}, 'listings/p1.jpg', 0, 0), (${archived}, 'listings/p2.jpg', 0, 0)`;
    const search = await createRequest(sql, "itest_del", "open");
    // A report they filed about someone else's listing, and an admin decision they made.
    const others = await createListing(sql, "itest_other", "published");
    await sql`INSERT INTO reports (reporter_id, listing_id, reason, created_at) VALUES ('itest_del', ${others}, 'Looks like a scam to me', 0)`;
    await sql`UPDATE users SET reviewed_by_id = 'itest_del' WHERE id = 'itest_other'`;
    await sql`INSERT INTO sessions (id, user_id, token, expires_at) VALUES ('itest_s', 'itest_del', 'itest_tok', now() + interval '1 day')`;
    const { syncTelegramPost } = await import("@/lib/telegram-posts");
    await syncTelegramPost(`offer:${offer}`, "Legacy offer");
    await sql`UPDATE users SET id_check_status='submitted' WHERE id='itest_del'`;
    return { offer, archived, search, others };
  }

  it("removes posts, group message, files, sessions; keeps anonymised moderation records", async () => {
    const { offer, search, others } = await member();
    expect(tg.messages.size).toBe(1);

    const { deleteAccount } = await import("@/lib/account-deletion");
    const report = await deleteAccount("itest_del");
    expect(report).toMatchObject({ deleted: true, offersRemoved: 2, searchesRemoved: 1, stillQueued: 0 });

    expect(await sql`SELECT 1 FROM users WHERE id = 'itest_del'`).toHaveLength(0);
    expect(await sql`SELECT 1 FROM listings WHERE host_id = 'itest_del'`).toHaveLength(0);
    expect(await sql`SELECT 1 FROM housing_requests WHERE id = ${search}`).toHaveLength(0);
    expect(await sql`SELECT 1 FROM sessions WHERE user_id = 'itest_del'`).toHaveLength(0);
    expect(tg.messages.size).toBe(0); // group post taken down
    expect((await sql`SELECT state FROM telegram_posts WHERE post_key = ${"offer:" + offer}`)[0].state).toBe("removed");
    expect(tg.r2Deletes.sort()).toEqual([
      "id-bucket/id-checks/doc.jpg", "id-bucket/id-checks/selfie.jpg",
      "photos-bucket/avatars/abc.jpg", "photos-bucket/listings/p1.jpg", "photos-bucket/listings/p2.jpg",
    ]);
    const [rep] = await sql`SELECT reporter_id, reason FROM reports WHERE listing_id = ${others}`;
    expect(rep).toMatchObject({ reporter_id: null, reason: "Looks like a scam to me" });
    expect((await sql`SELECT reviewed_by_id FROM users WHERE id = 'itest_other'`)[0].reviewed_by_id).toBeNull();
    expect(await sql`SELECT 1 FROM listings WHERE id = ${others}`).toHaveLength(1); // others' data untouched
    // Nothing personal left in the queue.
    const queue = await sql`SELECT kind, ref FROM deletion_cleanup`;
    expect(JSON.stringify(queue)).not.toMatch(/itest_del|555001/);
  });

  it("queues what failed and finishes it on retry; never skips silently", async () => {
    await member();
    tg.failR2(true);
    const { deleteAccount, processDeletionCleanup } = await import("@/lib/account-deletion");
    const report = await deleteAccount("itest_del");
    expect(report.deleted).toBe(true);
    expect(report.stillQueued).toBe(5);
    expect(await sql`SELECT 1 FROM users WHERE id = 'itest_del'`).toHaveLength(0);
    const open = await sql`SELECT last_error FROM deletion_cleanup WHERE done_at IS NULL`;
    expect(open).toHaveLength(5);
    expect(open.map(({ last_error }) => last_error)).toContain("Identity photo deletion failed.");
    tg.failR2(false);
    const retry = await processDeletionCleanup();
    expect(retry).toEqual({ done: 5, failed: 0 });
    expect(await sql`SELECT 1 FROM deletion_cleanup WHERE done_at IS NULL`).toHaveLength(0);
  });

  it("a member's posts leave discovery even if Telegram is down", async () => {
    const { offer } = await member();
    tg.script(() => "timeout");
    const { deleteAccount } = await import("@/lib/account-deletion");
    await deleteAccount("itest_del");
    expect(await sql`SELECT 1 FROM listings WHERE id = ${offer}`).toHaveLength(0);
    expect(await sql`SELECT 1 FROM deletion_cleanup WHERE kind = 'telegram_post' AND done_at IS NULL`).toHaveLength(1);
  });
});
