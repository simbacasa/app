/**
 * P0-E: no duplicate group posts after retries, edits, timeouts or
 * concurrent syncs. Telegram is a fake (src/test/telegram-mock.ts).
 */
import { describe, it, expect, vi, beforeAll, afterAll, beforeEach, afterEach } from "vitest";
import { hasTestDatabase, testSql, createUser, createListing, cleanup } from "@/test/db-fixtures";
import { fakeTelegram } from "@/test/telegram-mock";

const GROUP = "-100999";

describe.skipIf(!hasTestDatabase)("telegram posts (database, mocked Telegram)", () => {
  const sql = hasTestDatabase ? testSql() : null!;
  let tg: ReturnType<typeof fakeTelegram>;
  let listingId: number;

  beforeAll(() => cleanup(sql));
  afterAll(async () => { await cleanup(sql); await sql`DELETE FROM telegram_posts WHERE post_key LIKE 'offer:%' AND chat_id = ${GROUP}`; await sql.end(); });
  beforeEach(async () => {
    vi.stubEnv("TELEGRAM_BOT_TOKEN", "123:fake");
    vi.stubEnv("TELEGRAM_GROUP_ID", GROUP);
    tg = fakeTelegram();
    await cleanup(sql);
    await createUser(sql, "itest_tg");
    listingId = await createListing(sql, "itest_tg", "published", "Sunny room");
  });
  afterEach(async () => {
    await sql`DELETE FROM telegram_posts WHERE post_key = ${"offer:" + listingId}`;
    vi.unstubAllEnvs(); vi.unstubAllGlobals();
  });

  const bot = () => import("@/lib/bot");
  const row = async () => (await sql`SELECT * FROM telegram_posts WHERE post_key = ${"offer:" + listingId}`)[0];

  it("posts once, then repeated syncs with unchanged text do nothing", async () => {
    const { syncListingPost } = await bot();
    await syncListingPost(listingId);
    await syncListingPost(listingId);
    await syncListingPost(listingId);
    expect(tg.sends()).toHaveLength(1);
    expect(tg.calls.filter((c) => c.method === "editMessageText")).toHaveLength(0);
    const r = await row();
    expect(r.state).toBe("sent");
    const [l] = await sql`SELECT telegram_message_id FROM listings WHERE id = ${listingId}`;
    expect(Number(l.telegram_message_id)).toBe(Number(r.message_id)); // mirrored for the old app version
  });

  it("queues tracked posts for removal when verification is lost and permits distribution after verification", async () => {
    const { listingPostText } = await bot();
    const { getDb } = await import("@/db");
    const { inactiveOfferPosts } = await import("@/lib/telegram-posts");
    const key = `offer:${listingId}`;
    const swap = `${key}:swap`;
    await sql`INSERT INTO telegram_posts (post_key, chat_id, message_id, state)
      VALUES (${key}, ${GROUP}, 123, 'sent'), (${swap}, ${GROUP}, 456, 'sent')`;
    try {
      expect(await inactiveOfferPosts()).not.toContainEqual({ postKey: key });
      await sql`UPDATE users SET id_check_status = 'rejected' WHERE id = 'itest_tg'`;
      expect(await inactiveOfferPosts()).toEqual(expect.arrayContaining([{ postKey: key }, { postKey: swap }]));
      expect(await listingPostText(listingId, getDb())).toBeNull();
      await sql`UPDATE users SET id_check_status = 'verified' WHERE id = 'itest_tg'`;
      expect(await inactiveOfferPosts()).not.toContainEqual({ postKey: key });
      expect(await listingPostText(listingId, getDb())).toContain("Sunny room");
      expect(tg.sends()).toHaveLength(0);
    } finally {
      await sql`DELETE FROM telegram_posts WHERE post_key IN (${key}, ${swap})`;
    }
  });

  it("waits when Telegram asks for a pause, then sends the post once", async () => {
    const { syncListingPost, sendWaitingTelegramPosts } = await bot();
    let limited = true;
    tg.script((call) => call.method === "sendMessage" && limited
      ? { ok: false, description: "Too Many Requests: retry after 1", error_code: 429, parameters: { retry_after: 1 } } : undefined);
    await syncListingPost(listingId);
    expect((await row()).state).toBe("failed");
    await sendWaitingTelegramPosts(Date.now() + 100); // No time left to wait.
    expect(tg.sends()).toHaveLength(1);
    limited = false;
    const started = Date.now();
    await sendWaitingTelegramPosts(started + 10_000);
    expect(Date.now() - started).toBeGreaterThan(500);
    expect((await row()).state).toBe("sent");
    await sendWaitingTelegramPosts(Date.now() + 10_000);
    expect(tg.sends()).toHaveLength(2);
  });

  it("an edit updates the same message, never a new one", async () => {
    const { syncListingPost } = await bot();
    await syncListingPost(listingId);
    await sql`UPDATE listings SET title = 'Sunny room, now with a desk' WHERE id = ${listingId}`;
    await syncListingPost(listingId);
    expect(tg.sends()).toHaveLength(1);
    expect(tg.calls.filter((c) => c.method === "editMessageText")).toHaveLength(1);
    expect([...tg.messages.values()][0]).toMatch(/now with a desk/);
  });

  it("an edit that times out or is rate-limited is retried as an edit, not reposted", async () => {
    const { syncListingPost, retryTelegramPosts } = await bot();
    await syncListingPost(listingId);
    await sql`UPDATE listings SET title = 'Edited title' WHERE id = ${listingId}`;
    tg.script((c) => c.method === "editMessageText" ? "timeout" : undefined);
    await syncListingPost(listingId);
    tg.script((c) => c.method === "editMessageText" ? { ok: false, description: "Too Many Requests: retry after 5", error_code: 429 } : undefined);
    await syncListingPost(listingId);
    expect(tg.sends()).toHaveLength(1);
    expect((await row()).last_error).toBeTruthy();
    tg.script(() => undefined);
    const result = await retryTelegramPosts();
    expect(result.retried).toBeGreaterThanOrEqual(1);
    expect(tg.sends()).toHaveLength(1);
    expect([...tg.messages.values()][0]).toMatch(/Edited title/);
    expect((await row()).last_error).toBeNull();
  });

  it("a post someone deleted by hand is posted again (once)", async () => {
    const { syncListingPost } = await bot();
    await syncListingPost(listingId);
    tg.messages.clear();
    await sql`UPDATE listings SET title = 'Changed' WHERE id = ${listingId}`;
    await syncListingPost(listingId);
    await syncListingPost(listingId);
    expect(tg.sends()).toHaveLength(2);
    expect(tg.messages.size).toBe(1);
  });

  it("a send with no answer is never re-sent automatically", async () => {
    const { syncListingPost, retryTelegramPosts } = await bot();
    tg.script((c) => c.method === "sendMessage" ? "timeout" : undefined);
    await syncListingPost(listingId);
    tg.script(() => undefined);
    await syncListingPost(listingId);
    const result = await retryTelegramPosts();
    expect(tg.sends()).toHaveLength(1); // the one that may have arrived
    expect((await row()).state).toBe("unknown");
    expect(result.heldUnknown).toBe(1);
  });

  describe("once someone looked in the group", () => {
    const unsure = async () => {
      const { syncListingPost } = await bot();
      tg.script((c) => c.method === "sendMessage" ? "timeout" : undefined);
      await syncListingPost(listingId);
      tg.script(() => undefined);
      return (await import("@/lib/telegram-post-check")).settleTelegramPost;
    };
    const link = (id: number) => `https://t.me/c/999/7/${id}`;

    it("keeps the post that is there, so it can still be taken down", async () => {
      const settle = await unsure();
      const [id] = tg.messages.keys();
      tg.messages.set(id, "arrived");
      expect(await settle(`offer:${listingId}`, link(id))).toBe("in-group");
      expect(tg.sends()).toHaveLength(1);
      expect(await row()).toMatchObject({ state: "sent", message_id: String(id) });
      expect(await settle(`offer:${listingId}`, null)).toBe("changed");
      await sql`UPDATE listings SET status = 'taken' WHERE id = ${listingId}`;
      await (await bot()).syncListingPost(listingId);
      expect(tg.messages.size).toBe(0);
    });

    it("posts it once when it isn't there", async () => {
      const settle = await unsure();
      tg.messages.clear();
      expect(await settle(`offer:${listingId}`, null)).toBe("posted");
      expect(tg.messages.size).toBe(1);
      expect((await row()).state).toBe("sent");
    });

    it("refuses a link to another group or another home's post, and forgets one Telegram didn't confirm", async () => {
      const settle = await unsure();
      const [id] = tg.messages.keys();
      expect(await settle(`offer:${listingId}`, "https://t.me/c/123/5")).toBe("wrong-link");
      expect(await settle(`offer:${listingId}`, "hello")).toBe("wrong-link");
      await sql`INSERT INTO telegram_posts (post_key, chat_id, message_id, state) VALUES ('offer:99999998', ${GROUP}, 77, 'sent')`;
      expect(await settle(`offer:${listingId}`, link(77))).toBe("other-post");
      tg.script((c) => c.method === "editMessageText" ? "timeout" : undefined);
      expect(await settle(`offer:${listingId}`, link(id))).toBe("no-answer");
      expect(await row()).toMatchObject({ state: "unknown", message_id: null });
      expect(tg.sends()).toHaveLength(1);
    });
  });

  it("a send Telegram refused is retried by the daily job", async () => {
    const { syncListingPost, retryTelegramPosts } = await bot();
    tg.script((c) => c.method === "sendMessage" ? { ok: false, description: "Bad Request: not enough rights", error_code: 400 } : undefined);
    await syncListingPost(listingId);
    expect((await row()).state).toBe("failed");
    tg.script(() => undefined);
    await retryTelegramPosts();
    expect((await row()).state).toBe("sent");
    expect(tg.messages.size).toBe(1);
  });

  it("ten concurrent syncs of a new post send exactly one message", async () => {
    const { syncListingPost } = await bot();
    await Promise.all(Array.from({ length: 10 }, () => syncListingPost(listingId)));
    expect(tg.sends()).toHaveLength(1);
  });

  it("taking the place down deletes the post; deleting the listing removes it too", async () => {
    const { syncListingPost, removeListingPost } = await bot();
    await syncListingPost(listingId);
    await sql`UPDATE listings SET status = 'taken' WHERE id = ${listingId}`;
    await syncListingPost(listingId);
    expect(tg.messages.size).toBe(0);
    expect((await row()).state).toBe("removed");
    await sql`UPDATE listings SET status = 'published' WHERE id = ${listingId}`;
    await syncListingPost(listingId);
    expect(tg.messages.size).toBe(1);
    await sql`DELETE FROM listings WHERE id = ${listingId}`;
    await removeListingPost(listingId);
    expect(tg.messages.size).toBe(0);
  });

  it("does nothing at all without a bot token", async () => {
    vi.stubEnv("TELEGRAM_BOT_TOKEN", "");
    const { syncListingPost } = await bot();
    await syncListingPost(listingId);
    expect(tg.calls).toHaveLength(0);
  });
});
