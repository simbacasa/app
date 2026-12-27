import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, createListing, createRequest, createUser, hasTestDatabase, testSql } from "@/test/db-fixtures";
import { fromDayNumber, todayInBerlin } from "@/lib/dates";
import { fakeTelegram } from "@/test/telegram-mock";
import { publishOnce, publishWithinLimit } from "@/lib/post-limits";
import { deleteOwnPost } from "@/lib/reported-post";
import { retryGroupAccess } from "@/lib/group-access";
import { retrySupportNotifications, notifySupport } from "@/lib/support-notifications";
import { POST as report } from "@/app/api/reports/route";

const mocks = vi.hoisted(() => ({ mail: vi.fn(async (..._: unknown[]) => true), member: vi.fn(), later: [] as (() => unknown)[] }));
vi.mock("@/lib/billing-email", async original => {
  const real = await original<typeof import("@/lib/billing-email")>();
  return { ...real, accountEmailDeliveryAvailable: () => true, sendAccountEmail: mocks.mail };
});
vi.mock("next/server", async original => ({ ...await original<typeof import("next/server")>(), after: (task: () => unknown) => { mocks.later.push(task); } }));
vi.mock("@/lib/session", async original => ({ ...await original<typeof import("@/lib/session")>(), requireUser: mocks.member }));
vi.mock("@/lib/hq-session", () => ({
  requireHqWrite: async () => ({ id: "itest_hq_safe", role: "owner" }), hqCanWrite: () => true,
  recordHqAudit: vi.fn(), recordHqOutcome: vi.fn(), requireHqIdentityAccess: vi.fn(),
}));

// The HQ log can't be cleared, so every test has its own member.
let member = "";
const reporter = "itest_safeguard_reporter";
const group = "-100777";

describe.skipIf(!hasTestDatabase)("moderation safeguards", () => {
  const db = hasTestDatabase ? testSql() : null!;
  let bot: ReturnType<typeof fakeTelegram>;
  const flush = async () => { for (const task of mocks.later.splice(0)) await task(); };
  const hq = async (route: "/api/admin" | "/api/admin/members", body: object) => {
    const { POST } = route === "/api/admin" ? await import("@/app/api/admin/route") : await import("@/app/api/admin/members/route");
    const response = await POST(new Request("http://localhost", { method: "POST", body: JSON.stringify(body) }));
    expect(response.status, await response.clone().text()).toBe(200);
    await flush();
    return response;
  };
  const groupCalls = () => bot.calls.filter(call => /anChatMember$/.test(call.method)).map(call => [call.method, call.params]);
  const postOffer = async (city = "Berlin") => {
    const id = await createListing(db, member, "archived");
    return publishOnce("offer", member, randomUUID(), async tx => {
      await tx.execute(sql`update listings set status='published', city=${city} where id=${id}`);
      return id;
    });
  };
  const send = (body: object) => report(new Request("http://localhost", { method: "POST", headers: { origin: "http://localhost" }, body: JSON.stringify(body) }));

  const clear = async () => {
    await db`delete from reports where reporter_id like 'itest\\_%'`;
    await cleanup(db);
    await db`delete from support_requests`;
    await db`delete from billing_email_dispatches where key like 'support:%'`;
  };

  beforeEach(async () => {
    await clear();
    member = `itest_safeguard_${randomUUID()}`;
    vi.stubEnv("CHARGING_STARTS", fromDayNumber(todayInBerlin() + 32));
    mocks.mail.mockClear(); mocks.later.length = 0;
    vi.stubEnv("BETTER_AUTH_URL", "http://localhost");
    vi.stubEnv("BETTER_AUTH_SECRET", `synthetic-${randomUUID()}`);
    vi.stubEnv("TELEGRAM_BOT_TOKEN", "test-bot");
    vi.stubEnv("TELEGRAM_GROUP_ID", group);
    bot = fakeTelegram();
    await createUser(db, member, { telegramId: 990303 });
    await createUser(db, reporter);
    const { getDb } = await import("@/db");
    mocks.member.mockResolvedValue(await getDb().query.users.findFirst({ where: (user, { eq }) => eq(user.id, reporter) }));
  });
  afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });
  afterAll(async () => { await clear(); await db.end(); });

  it("takes a suspended member out of the group and lets a restored one back in", async () => {
    await hq("/api/admin/members", { action: "suspend", target: member, reason: "Checking" });
    expect(groupCalls()).toEqual([["banChatMember", { chat_id: group, user_id: 990303 }]]);
    expect(await retryGroupAccess()).toBe(0);
    await hq("/api/admin/members", { action: "restore", target: member, reason: "Sorted" });
    expect(groupCalls()[1]).toEqual(["unbanChatMember", { chat_id: group, user_id: 990303, only_if_banned: true }]);
  });

  it("takes a removed or deleted member out of the group", async () => {
    await hq("/api/admin/members", { action: "remove", target: member, reason: "House Rules" });
    expect(groupCalls().map(([method]) => method)).toEqual(["banChatMember"]);
    await hq("/api/admin/members", { action: "delete", target: member, reason: "Asked for it" });
    expect(groupCalls().map(([method]) => method)).toEqual(["banChatMember", "banChatMember", "unbanChatMember"]);
  });

  it("tries again daily when Telegram refuses", async () => {
    bot.script(call => call.method === "banChatMember" ? { ok: false, description: "Bad Request: not enough rights" } : undefined);
    await hq("/api/admin/members", { action: "suspend", target: member, reason: "Checking" });
    expect(await db`select action from hq_audit where target=${member} and action like 'telegram-group%' order by id desc limit 1`)
      .toEqual([{ action: "telegram-group-needs-review" }]);
    expect(await retryGroupAccess()).toBe(0);
    bot.script(() => undefined);
    expect(await retryGroupAccess()).toBe(1);
    expect(await retryGroupAccess()).toBe(0);
  });

  it("asks HQ to remove a deleted member by hand when Telegram refuses", async () => {
    bot.script(call => call.method === "banChatMember" ? { ok: false, description: "Bad Request: not enough rights" } : undefined);
    const response = await hq("/api/admin/members", { action: "delete", target: member, reason: "Asked for it" });
    expect(await response.json()).toEqual({ ok: true, removeFromGroupByHand: true });
    expect(await db`select action, target from hq_audit where action like 'telegram-group%' order by id desc limit 1`)
      .toEqual([{ action: "telegram-group-remove-by-hand", target: null }]);
    expect(await retryGroupAccess()).toBe(0);
  });

  it("stops at five new posts a day, also when earlier ones were deleted", async () => {
    for (let i = 0; i < 5; i++) {
      const { id } = await postOffer();
      expect(await deleteOwnPost("offer", id, member)).toBe(true);
    }
    await expect(postOffer()).rejects.toThrow("You’ve put up 5 posts in the last 24 hours.");
    await db`update listing_publication_entitlements set published_at = now() - interval '25 hours' where user_id=${member}`;
    const { id } = await postOffer();
    await db`update listing_publication_entitlements set published_at = now() where user_id=${member}`;
    // Editing a post that is online isn't a new post.
    await publishWithinLimit("offer", member, { postId: id, isAlreadyActive: async () => true }, async () => true);
  });

  it("keeps a hidden post and refuses the same kind in that city until it's restored", async () => {
    const { id } = await postOffer();
    await hq("/api/admin", { action: "hide", listingId: id, reasonCode: "scam" });
    await expect(deleteOwnPost("offer", id, member)).rejects.toThrow("currently hidden");
    await expect(postOffer(" berlin ")).rejects.toThrow("We’ve hidden a post of yours in this city");
    const other = await postOffer("Hamburg");
    // Moving another post into that city is the same thing.
    const move = (city: string) => publishWithinLimit("offer", member, { postId: other.id, isAlreadyActive: async () => true },
      async tx => { await tx.execute(sql`update listings set city=${city} where id=${other.id}`); return true; });
    await expect(move("Berlin")).rejects.toThrow("We’ve hidden a post");
    await move("Munich");
    await deleteOwnPost("offer", other.id, member);
    await hq("/api/admin", { action: "unhide", listingId: id, reason: "Fine" });
    expect(await deleteOwnPost("offer", id, member)).toBe(true);
    await postOffer();
  });

  it("lets someone replace a post that was only out of date", async () => {
    const { id } = await postOffer();
    await hq("/api/admin", { action: "hide", listingId: id, reasonCode: "unavailable" });
    await postOffer();
  });

  it("keeps a copy of a reported post, and only while the report is open", async () => {
    const offer = await createListing(db, member, "published", "Sunny room");
    const search = await createRequest(db, member, "open");
    await db`update housing_requests set note='Send me money first', launch_entitled=true where id=${search}`;
    await db`update listings set launch_entitled=true where id=${offer}`;
    expect((await send({ kind: "offer", listingId: offer, category: "scam" })).status).toBe(200);
    expect((await send({ kind: "search", listingId: search, category: "scam", details: "Fake" })).status).toBe(200);
    await db`update reports set status='dismissed' where listing_id=${offer}`;
    await deleteOwnPost("offer", offer, member);
    await deleteOwnPost("search", search, member);
    const rows = await db`select reason, reported_member_id from reports where reporter_id=${reporter} order by id`;
    expect(rows[0].reason).toBe("");
    expect(rows[1].reason).toMatch(/^Fake\n\nThe owner deleted this post\. It said:\nHome search in Berlin, DE\n.+\nSend me money first$/);
    expect(rows[1].reported_member_id).toBe(member);
  });

  it("reopens a report that gets worse and emails about it again", async () => {
    const offer = await createListing(db, member, "published");
    await db`update listings set launch_entitled=true where id=${offer}`;
    await send({ kind: "offer", listingId: offer, category: "outdated" });
    await flush();
    await db`update reports set status='dismissed', resolved_at=1 where listing_id=${offer}`;
    await Promise.all([1, 2].map(() => send({ kind: "offer", listingId: offer, category: "scam", details: "Asks for a deposit" })));
    await flush();
    await send({ kind: "offer", listingId: offer, category: "scam", details: "Asks for a deposit" });
    await flush();
    const [row] = await db`select * from reports where listing_id=${offer}`;
    expect(row).toMatchObject({ status: "open", resolved_at: null, category: "scam", notified_at: expect.any(Date) });
    expect(row.reason.match(/Asks for a deposit/g)).toHaveLength(1);
    expect(mocks.mail.mock.calls.map(call => [call[0], call[2]])).toEqual([
      [`support:report:${row.id}`, "New report: Already taken, or the owner doesn’t reply"],
      [`support:report:${row.id}:2`, "Reported again: Scam or fake listing"],
    ]);
  });

  it("sends at most 20 contact emails a day and one summary for the rest", async () => {
    mocks.mail.mockImplementation(async key => {
      await db`insert into billing_email_dispatches (key, state, attempted_at) values (${String(key)}, 'accepted', now())`;
      return true;
    });
    const ids = Array.from({ length: 23 }, () => randomUUID());
    for (const id of ids) {
      await db`insert into support_requests (id, topic, message, reply_email) values (${id}, 'general', 'Hi', 'a@example.test')`;
      await notifySupport("contact", id);
    }
    expect(mocks.mail).toHaveBeenCalledTimes(20);
    await retrySupportNotifications();
    expect(mocks.mail).toHaveBeenCalledTimes(21);
    expect(mocks.mail.mock.calls[20][2]).toBe("3 more contact requests");
    await retrySupportNotifications();
    expect(mocks.mail).toHaveBeenCalledTimes(21);
    mocks.mail.mockImplementation(async () => true);
  });
});
