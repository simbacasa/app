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
  const syncTransport = async (id: number) => {
    const { syncTelegramPost } = await import("@/lib/telegram-posts");
    const { listingPostText } = await bot();
    return syncTelegramPost(`offer:${id}`, (tx) => listingPostText(id, tx));
  };
  const row = async () => (await sql`SELECT * FROM telegram_posts WHERE post_key = ${"offer:" + listingId}`)[0];

  it("posts once, then repeated syncs with unchanged text do nothing", async () => {
    const syncListingPost = syncTransport;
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

  it("an edit updates the same message, never a new one", async () => {
    const syncListingPost = syncTransport;
    await syncListingPost(listingId);
    await sql`UPDATE listings SET title = 'Sunny room, now with a desk' WHERE id = ${listingId}`;
    await syncListingPost(listingId);
    expect(tg.sends()).toHaveLength(1);
    expect(tg.calls.filter((c) => c.method === "editMessageText")).toHaveLength(1);
    expect([...tg.messages.values()][0]).toMatch(/now with a desk/);
  });

  it("an edit that times out or is rate-limited is retried as an edit, not reposted", async () => {
    const { retryTelegramPosts } = await bot();
    const syncListingPost = syncTransport;
    await syncListingPost(listingId);
    await sql`UPDATE listings SET title = 'Edited title' WHERE id = ${listingId}`;
    tg.script((c) => c.method === "editMessageText" ? "timeout" : undefined);
    await syncListingPost(listingId);
    tg.script((c) => c.method === "editMessageText" ? { ok: false, description: "Too Many Requests: retry after 5", error_code: 429 } : undefined);
    await syncListingPost(listingId);
    expect(tg.sends()).toHaveLength(1);
    expect((await row()).last_error).toBeTruthy();
    tg.script(() => undefined);
    await syncListingPost(listingId);
    expect(tg.sends()).toHaveLength(1);
    expect([...tg.messages.values()][0]).toMatch(/Edited title/);
    expect((await row()).last_error).toBeNull();
  });

  it("a post someone deleted by hand is posted again (once)", async () => {
    const syncListingPost = syncTransport;
    await syncListingPost(listingId);
    tg.messages.clear();
    await sql`UPDATE listings SET title = 'Changed' WHERE id = ${listingId}`;
    await syncListingPost(listingId);
    await syncListingPost(listingId);
    expect(tg.sends()).toHaveLength(2);
    expect(tg.messages.size).toBe(1);
  });

  it("a send with no answer is never re-sent automatically", async () => {
    const { retryTelegramPosts } = await bot();
    const syncListingPost = syncTransport;
    tg.script((c) => c.method === "sendMessage" ? "timeout" : undefined);
    await syncListingPost(listingId);
    tg.script(() => undefined);
    await syncListingPost(listingId);
    const result = await retryTelegramPosts();
    expect(tg.sends()).toHaveLength(1); // the one that may have arrived
    expect((await row()).state).toBe("unknown");
    expect(result.heldUnknown).toBe(1);
  });

  it("a send Telegram refused can retry on a subsequent sync", async () => {
    const { retryTelegramPosts } = await bot();
    const syncListingPost = syncTransport;
    tg.script((c) => c.method === "sendMessage" ? { ok: false, description: "Bad Request: not enough rights", error_code: 400 } : undefined);
    await syncListingPost(listingId);
    expect((await row()).state).toBe("failed");
    tg.script(() => undefined);
    await syncListingPost(listingId);
    expect((await row()).state).toBe("sent");
    expect(tg.messages.size).toBe(1);
  });

  it("ten concurrent syncs of a new post send exactly one message", async () => {
    const syncListingPost = syncTransport;
    await Promise.all(Array.from({ length: 10 }, () => syncListingPost(listingId)));
    expect(tg.sends()).toHaveLength(1);
  });

  it("taking the place down deletes the post; deleting the listing removes it too", async () => {
    const { syncListingPost, removeListingPost } = await bot();
    await syncTransport(listingId);
    await sql`UPDATE listings SET status = 'taken' WHERE id = ${listingId}`;
    await syncListingPost(listingId);
    expect(tg.messages.size).toBe(0);
    expect((await row()).state).toBe("removed");
    await sql`UPDATE listings SET status = 'published' WHERE id = ${listingId}`;
    await syncTransport(listingId);
    expect(tg.messages.size).toBe(1);
    await sql`DELETE FROM listings WHERE id = ${listingId}`;
    await removeListingPost(listingId);
    expect(tg.messages.size).toBe(0);
  });

  it("never creates individual announcements and deduplicates the actual daily summary", async () => {
    const { syncListingPost } = await bot();
    const { sendDailyPublicationSummary } = await import("@/lib/telegram-publication-summary");
    await syncListingPost(listingId);
    expect(tg.sends()).toHaveLength(0);

    const now = new Date();
    const yesterday = Date.parse(now.toISOString().slice(0, 10)) - 86_400_000;
    const digestKey = "digest:" + now.toISOString().slice(0, 10).replaceAll("-", "");
    await sql`UPDATE listings SET created_at = ${yesterday}, city = 'Isolated Test City' WHERE id = ${listingId}`;
    try {
      await Promise.all([sendDailyPublicationSummary(now), sendDailyPublicationSummary(now)]);
      expect(tg.sends()).toHaveLength(1);
      expect([...tg.messages.values()][0]).toContain("Isolated Test City — 1 new home · 0 new searches");
      expect([...tg.messages.values()][0]).not.toContain("Sunny room");
    } finally {
      await sql`DELETE FROM telegram_posts WHERE post_key = ${digestKey}`;
    }
  });

  it("does nothing at all without a bot token", async () => {
    vi.stubEnv("TELEGRAM_BOT_TOKEN", "");
    const syncListingPost = syncTransport;
    await syncListingPost(listingId);
    expect(tg.calls).toHaveLength(0);
  });
});
