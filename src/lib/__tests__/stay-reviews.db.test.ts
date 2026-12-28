/** Replies, reports, news and former members, through the real routes with a fake Telegram. */
import { randomUUID } from "node:crypto";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, createListing, createUser, hasTestDatabase, testSql } from "@/test/db-fixtures";
import { fakeTelegram } from "@/test/telegram-mock";
import { todayInBerlin } from "@/lib/dates";
import { deleteAccount } from "../account-deletion";
import { completedExperienceCount, publishedExperiences, unseenNoCount } from "../home-sharing-experiences";
import { openWriterQuestion } from "../review-reports";
import { sendReviewNews } from "../stay-news";

let currentUserId = "";
let background: Promise<unknown>[] = [];
vi.mock("next/server", () => ({ after: (run: () => unknown) => { background.push(Promise.resolve().then(run)); } }));
vi.mock("@/lib/hq-session", () => ({ requireHqWrite: async () => ({ id: "itest_hq", role: "owner", lane: "local" }) }));
vi.mock("@/lib/support-notifications", () => ({ notifySupport: async () => undefined }));
vi.mock("@/lib/support-rate", () => ({ allowSupportSubmission: async () => true }));
vi.mock("@/lib/application-form-origin", () => ({ applicationFormOrigin: () => true }));
vi.mock("@/lib/session", async original => {
  const user = async () => {
    const { getDb } = await import("@/db");
    const { users } = await import("@/db/schema");
    const { eq } = await import("drizzle-orm");
    return (await getDb().select().from(users).where(eq(users.id, currentUserId)))[0];
  };
  return { ...await original<typeof import("@/lib/session")>(), requireApprovedMember: user, requireUser: user };
});

describe.skipIf(!hasTestDatabase)("stay reviews", () => {
  const sql = hasTestDatabase ? testSql() : null!;
  const today = todayInBerlin();
  const [host, guest] = ["itest_review_host", "itest_review_guest"];
  const chats = { [host]: 882001, [guest]: 882002 };
  let tg: ReturnType<typeof fakeTelegram>;
  let listing: number, stay: string;

  const heard = (who: string) => tg.sends().filter(call => call.params.chat_id === chats[who]).map(call => String(call.params.text));
  async function settled(response: Response) {
    while (background.length) await Promise.all(background.splice(0));
    return response.status;
  }
  const json = (method: string, body: object) => new Request("http://localhost/api", { method, body: JSON.stringify(body), headers: { "Content-Type": "application/json" } });
  async function write(who: string, body = "A lovely home.", recommendation = "absolutely") {
    currentUserId = who;
    const { POST } = await import("@/app/api/experiences/[id]/route");
    return settled(await POST(json("POST", { answers: ["yes", null, null, null], recommendation, body, stayHappened: true }), { params: Promise.resolve({ id: stay }) }));
  }
  async function patch(who: string, id: number, action: "reply" | "side", text: string) {
    currentUserId = who;
    const { PATCH } = await import("@/app/api/reviews/[id]/route");
    return settled(await PATCH(json("PATCH", { action, text }), { params: Promise.resolve({ id: String(id) }) }));
  }
  async function report(who: string, reviewId: number, stayDenied = false, details = "This isn't true.") {
    currentUserId = who;
    const { POST } = await import("@/app/api/reports/route");
    return settled(await POST(json("POST", { kind: "review", reviewId, details, stayDenied })));
  }
  async function hq(path: "review-reports" | "experiences", fields: Record<string, string | number>) {
    const { POST } = path === "experiences" ? await import("@/app/api/admin/experiences/route") : await import("@/app/api/admin/review-reports/route");
    const body = new FormData();
    for (const [key, value] of Object.entries(fields)) body.set(key, String(value));
    return settled(await POST(new Request("http://localhost/api", { method: "POST", body })));
  }
  const about = async (who: string) => (await publishedExperiences(who))[0];
  const openReport = async () => (await sql`SELECT * FROM reports WHERE review_id IS NOT NULL ORDER BY id DESC LIMIT 1`)[0];

  // Reports outlive the accounts, and an open one would be emailed by the next test that sends pending reports.
  const wipe = async () => { await sql`DELETE FROM reports WHERE reporter_id LIKE 'itest\\_%'`; await cleanup(sql); };
  beforeAll(wipe);
  afterAll(async () => { await wipe(); await sql.end(); });
  beforeEach(async () => {
    vi.stubEnv("TELEGRAM_BOT_TOKEN", "123:fake");
    tg = fakeTelegram();
    await wipe();
    for (const [id, name] of [[host, "Cleo Berg"], [guest, "Finn Lund"]]) {
      await createUser(sql, id, { telegramId: chats[id] });
      await sql`UPDATE users SET name=${name} WHERE id=${id}`;
    }
    listing = await createListing(sql, host, "published");
    stay = randomUUID();
    await sql`INSERT INTO stays (arrangement_id,listing_id,listing_title,host_id,guest_id,starts_on,ends_on)
      VALUES (${stay},${listing},'Test room',${host},${guest},${today - 9},${today - 2})`;
  });
  afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

  it("tells the other person that a review is waiting, then the first writer that both are out", async () => {
    expect(await write(guest)).toBe(200);
    expect(await write(guest, "Edited.")).toBe(200);
    expect(heard(host)).toEqual([expect.stringContaining("Finn has written a review.")]);
    expect(heard(host)[0]).not.toContain("Edited");
    expect(await write(host)).toBe(200);
    expect(heard(guest)).toEqual([expect.stringContaining("Cleo’s review is on your profile now and yours is on theirs.")]);
    await sendReviewNews();
    expect([heard(host).length, heard(guest).length]).toEqual([1, 1]);
  });

  it("tells the person about a review that comes out alone after 14 days, once", async () => {
    await write(guest);
    tg.calls.length = 0;
    await sql`UPDATE stays SET starts_on=${today - 20},ends_on=${today - 14} WHERE arrangement_id=${stay}`;
    await sendReviewNews();
    await sendReviewNews();
    expect(heard(host)).toEqual([expect.stringContaining("You have a new review.")]);
    expect(heard(guest)).toEqual([]);
  });

  it("emails the invitation when Telegram can't reach the person", async () => {
    await sql`UPDATE users SET telegram_id=NULL, account_email='review@test.invalid', account_email_verified_at=now() WHERE id=${host}`;
    const send = vi.fn(async (..._: unknown[]) => true);
    vi.doMock("@/lib/billing-email", async original => ({ ...await original<object>(), sendAccountEmail: send }));
    vi.resetModules();
    try {
      await (await import("../stay-news")).sendReviewNews();
      expect(send.mock.calls.map(call => call[1])).toEqual(["review@test.invalid"]);
      expect(heard(guest)).toEqual([expect.stringContaining("How was your stay?")]);
    } finally { vi.doUnmock("@/lib/billing-email"); vi.resetModules(); }
  });

  it("lets only the person it's about reply, change the reply and take it back", async () => {
    await write(guest); await write(host);
    const { id } = await about(host);
    expect(await patch(guest, id, "reply", "Not mine to answer")).toBe(409);
    expect(await patch(host, id, "reply", "Thank you, Finn!")).toBe(204);
    expect((await about(host)).reply).toBe("Thank you, Finn!");
    await patch(host, id, "reply", " ");
    expect((await about(host)).reply).toBeNull();
  });

  it("asks the writer, keeps or removes the review and tells both", async () => {
    await write(guest, "Awful.", "no"); await write(host);
    const { id } = await about(host);
    expect(await report(guest, id)).toBe(404); // not about them
    expect(await report(host, id)).toBe(200);
    expect((await about(host)).id).toBe(id); // stays visible meanwhile
    const { id: first } = await openReport();
    expect(await patch(guest, id, "side", "Too early")).toBe(409);
    expect(await hq("review-reports", { action: "ask", report: first, question: "What happened?" })).toBe(303);
    expect(heard(guest).at(-1)).toContain("What happened?");
    expect(await openWriterQuestion(stay, guest)).toMatchObject({ question: "What happened?", side: null });
    expect(await openWriterQuestion(stay, host)).toBeNull();
    expect(await patch(guest, id, "side", "It was cold.")).toBe(204);
    expect((await openReport()).writer_side).toBe("It was cold.");
    expect(await hq("review-reports", { action: "keep", report: first })).toBe(303);
    expect(await hq("review-reports", { action: "keep", report: first })).toBe(409);
    expect(heard(host).at(-1)).toContain("Finn’s review of you. It doesn’t break our rules");
    expect(heard(guest).at(-1)).toContain("your review of Cleo. It doesn’t break our rules");

    expect(await report(host, id, false, "There is more.")).toBe(200);
    expect(await openReport()).toMatchObject({ id: first, status: "open", writer_question: null });
    expect(await hq("review-reports", { action: "remove", report: first, reason: "insulting" })).toBe(303);
    expect(await publishedExperiences(host)).toEqual([]);
    for (const who of [host, guest]) expect(heard(who).at(-1)).toContain("removed it because it contains insults or threats");
  });

  it("hides a review while HQ checks whether the stay took place, but only the first time", async () => {
    await write(guest); await write(host);
    const { id } = await about(host);
    await report(host, id, true);
    expect(await publishedExperiences(host)).toEqual([]);
    await hq("review-reports", { action: "keep", report: (await openReport()).id });
    expect((await about(host)).id).toBe(id);
    await report(host, id, true, "Really not.");
    expect((await about(host)).id).toBe(id);
  });

  it("sends what went wrong after a “No” to the team only", async () => {
    currentUserId = guest;
    const { POST } = await import("@/app/api/experiences/[id]/route");
    const send = async (recommendation: string, concern: object) => {
      const response = await POST(json("POST", { answers: [null, null, null, null], recommendation, body: "Not for me.", stayHappened: true, concern }), { params: Promise.resolve({ id: stay }) });
      await settled(response);
      return response.status === 200 ? (await response.json()).concernSent : response.status;
    };
    const concerns = () => sql`SELECT role,note,flag_open,concern_only FROM stay_feedback WHERE author_id=${guest}`;
    const concern = { topics: ["home", "money"], details: "No heating.", contact: true };
    expect(await send("maybe", concern)).toBeNull(); // chosen "No" first, then changed their mind
    expect(await send("no", { topics: [], details: " ", contact: false })).toBeNull();
    expect(await send("no", { ...concern, topics: ["nonsense"] })).toBe(400);
    expect(await concerns()).toEqual([]);
    expect(await send("no", concern)).toBe(true);
    expect(await send("no", concern)).toBe(true); // the review changed again, the message didn't
    expect(await concerns()).toEqual([{ role: "guest", flag_open: true, concern_only: true,
      note: "The home wasn’t as described · Money or agreements\n\nNo heating.\n\nPlease get in touch with me." }]);
    expect(heard(host).join()).not.toContain("heating");
  });

  it("shows HQ a “No” until someone has looked at it", async () => {
    const before = await unseenNoCount();
    await write(guest, "Not for me.", "no");
    expect(await unseenNoCount()).toBe(before + 1);
    const [{ id }] = await sql`SELECT id FROM reviews WHERE author_id=${guest}`;
    expect(await hq("experiences", { action: "seen", id })).toBe(303);
    expect(await unseenNoCount()).toBe(before);
  });

  it.each([[guest, host], [host, guest]])("keeps what a former member wrote, without naming them (%s)", async (leaver, stayer) => {
    await write(leaver, `Lovely weeks. Yours, ${leaver === guest ? "Finn" : "Cleo"}`);
    await write(stayer);
    await patch(stayer, (await about(stayer)).id, "reply", `Thanks ${leaver === guest ? "Finn" : "Cleo"}!`);
    await deleteAccount(leaver);
    const review = await about(stayer);
    expect(review).toMatchObject({ author_id: null, author_name: null, author_image: null, body: "Lovely weeks. Yours, [name removed]",
      reply: "Thanks [name removed]!", by_host: leaver === host, end_day: today - 2 });
    expect(await publishedExperiences(stayer, listing)).toHaveLength(leaver === guest ? 1 : 0);
    expect(await completedExperienceCount(stayer)).toBe(1);
    expect((await sql`SELECT answers FROM reviews WHERE id=${review.id}`)[0].answers).toEqual([null, null, null, null]);
    expect(await report(stayer, review.id)).toBe(200);
    expect(await hq("review-reports", { action: "ask", report: (await openReport()).id, question: "Hm?" })).toBe(409);
    expect(await hq("review-reports", { action: "remove", report: (await openReport()).id, reason: "private" })).toBe(303);
    expect(await publishedExperiences(stayer)).toEqual([]);
  });

  it("publishes a former member's only review after the 14 days, and drops those of a suspended member", async () => {
    await write(guest);
    await deleteAccount(guest);
    expect(await publishedExperiences(host)).toEqual([]);
    await sql`UPDATE reviews SET kept_end_day=${today - 14} WHERE subject_id=${host}`;
    expect(await publishedExperiences(host)).toHaveLength(1);
    await createUser(sql, guest, { telegramId: chats[guest] });
    stay = randomUUID();
    await sql`INSERT INTO stays (arrangement_id,listing_title,host_id,guest_id,starts_on,ends_on) VALUES (${stay},'Test room',${host},${guest},${today - 9},${today - 2})`;
    await write(guest); await write(host);
    await sql`UPDATE users SET is_banned=true WHERE id=${guest}`;
    await deleteAccount(guest);
    expect(await publishedExperiences(host)).toHaveLength(1);
  });
});
