/** The daily clean-up against a real database, with fake Telegram and R2. */
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, createListing, createRequest, createUser, hasTestDatabase, testSql } from "@/test/db-fixtures";
import { fakeTelegram } from "@/test/telegram-mock";
import { deleteAccount } from "../account-deletion";
import { requestAccountEmail } from "../account-email";
import { leftoverPhotos, longSuspensions, retentionOverview, runDataRetention } from "../data-retention";
import { changeMemberSuspension } from "../hq-member-management";
import { memberRemoval, removedMatches } from "../member-removal";

const mail = vi.hoisted(() => ({ sendAccountEmail: vi.fn(async (..._: unknown[]) => true) }));
vi.mock("@/lib/billing-email", async (original) => ({ ...await original<typeof import("../billing-email")>(), ...mail }));

describe.skipIf(!hasTestDatabase)("data retention", () => {
  const sql = hasTestDatabase ? testSql() : null!;
  const owner = "itest_keep_owner", person = "itest_keep_person", other = "itest_keep_other";
  const uuid = (digit: number) => `${digit}`.repeat(8) + "-1111-4111-8111-" + "1".repeat(12);
  const upload = (user: string, digit: number) => `uploads/${user}/${uuid(digit)}.jpg`;
  let tg: ReturnType<typeof fakeTelegram>;

  const exists = async (id: string) => (await sql`SELECT 1 FROM users WHERE id = ${id}`).length === 1;
  const remove = (at: string, id = person) => sql.begin(async tx => {
    await tx`UPDATE users SET is_banned = true WHERE id = ${id}`;
    await tx`INSERT INTO membership_billing_events (key, user_id, kind, details, created_at)
      VALUES (${`member-removed:${id}:${at}`}, ${id}, 'member-removed', ${tx.json({ cents: 1096, refundId: "re_keep", reason: "Repeated spam." })}, ${at})`;
  });
  const draft = (user: string, digit: number, keys: string[], updated: string) => sql`INSERT INTO publishing_drafts (id, owner_id, kind, snapshot, version, updated_at)
    VALUES (${uuid(digit)}, ${user}, 'offer', ${sql.json({ photoKeys: keys })}, 1, ${updated})`;
  const run = (now: string) => runDataRetention(new Date(now));
  const queued = async () => (await sql`SELECT ref FROM deletion_cleanup WHERE done_at IS NULL ORDER BY ref`).map(row => row.ref);

  async function reset() {
    await cleanup(sql);
    await sql`DELETE FROM deletion_cleanup`;
    await sql`DELETE FROM kept_contract_emails WHERE recipient LIKE '%@keep.example'`;
    await sql`DELETE FROM membership_declarations WHERE email LIKE '%@keep.example'`;
    await sql`DELETE FROM support_requests WHERE reply_email LIKE '%@keep.example'`;
    await sql`DELETE FROM reports WHERE reason LIKE 'itest_keep%'`;
  }
  beforeEach(async () => {
    await reset();
    mail.sendAccountEmail.mockClear().mockResolvedValue(true);
    for (const [key, value] of Object.entries({
      TELEGRAM_BOT_TOKEN: "123:fake", TELEGRAM_GROUP_ID: "-100998", R2_ACCOUNT_ID: "acc", R2_ACCESS_KEY_ID: "k", R2_SECRET_ACCESS_KEY: "s",
      R2_BUCKET: "photos-bucket", R2_ID_BUCKET: "id-bucket", DATA_RETENTION_MODE: "delete",
    })) vi.stubEnv(key, value);
    tg = fakeTelegram();
    await createUser(sql, owner, { isAdmin: true });
    await createUser(sql, person, { telegramId: 777001 });
    await createUser(sql, other, { telegramId: 777002 });
  });
  afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });
  afterAll(async () => { await reset(); await sql.end(); });

  it("only lists what is due until deletion is switched on", async () => {
    await sql`UPDATE users SET member_status = 'rejected', reviewed_at = '2026-01-10T12:00:00Z' WHERE id = ${person}`;
    vi.stubEnv("DATA_RETENTION_MODE", "list");
    const now = "2026-07-10T12:00:01Z";
    const result = await run(now);
    expect(result).toMatchObject({ mode: "list", counts: { "declined-applications": 1 }, failed: [] });
    expect(await exists(person)).toBe(true);
    const rule = (await retentionOverview(new Date(now))).find(row => row.key === "declined-applications")!;
    expect(rule).toMatchObject({ due: 1, records: [{ id: person }] });
    vi.stubEnv("DATA_RETENTION_MODE", "off");
    expect(await run(now)).toEqual({ mode: "off", counts: {}, failed: [] });
  });

  it("deletes a declined application after six months and not a moment earlier", async () => {
    await sql`UPDATE users SET member_status = 'rejected', reviewed_at = '2026-01-10T12:00:00Z' WHERE id = ${person}`;
    await run("2026-07-10T12:00:00Z");
    expect(await exists(person)).toBe(true);
    await run("2026-07-10T12:00:01Z");
    expect(await exists(person)).toBe(false);
    expect(await exists(other)).toBe(true);
  });

  it("deletes unfinished applications but never one that waits for us", async () => {
    await sql`UPDATE users SET member_status = 'pending', last_seen_at = '2026-01-10T12:00:00Z' WHERE id IN (${person}, ${other})`;
    await sql`UPDATE users SET join_requested_at = '2026-01-10T12:00:00Z', id_check_status = 'none' WHERE id = ${other}`;
    await run("2026-08-01T00:00:00Z");
    expect(await exists(person)).toBe(false);
    expect(await exists(other)).toBe(true);
    // We asked something and never heard back: six months from the question.
    await sql`UPDATE users SET application_followup_requested_at = '2026-03-01T00:00:00Z' WHERE id = ${other}`;
    await run("2026-08-31T00:00:00Z");
    expect(await exists(other)).toBe(true);
    await run("2026-09-02T00:00:00Z");
    expect(await exists(other)).toBe(false);
  });

  it("clears a removed member after six months, keeps the block and deletes the rest after the third year", async () => {
    await sql`UPDATE users SET bio = 'Hello', account_email = 'person@keep.example', account_email_verified_at = now(),
      image = 'https://t.me/pic.jpg', profile_answers = '{"a":"b"}' WHERE id = ${person}`;
    await sql`INSERT INTO accounts (id, account_id, provider_id, user_id, id_token) VALUES ('itest_keep_account', '777001', 'telegram', ${person}, 'token')`;
    const listing = await createListing(sql, person, "hidden");
    await sql`INSERT INTO listing_photos (listing_id, r2_key, sort_order, created_at) VALUES (${listing}, ${upload(person, 1)}, 0, 0)`;
    const search = await createRequest(sql, person, "hidden");
    await sql`INSERT INTO reports (reporter_id, reported_member_id, listing_id, reason, created_at) VALUES (${other}, ${person}, ${listing}, 'itest_keep spam', 0)`;
    await draft(person, 2, [upload(person, 2), upload(other, 3)], "2026-12-01T00:00:00Z");
    await sql`INSERT INTO identity_codes (user_id, person_code) VALUES (${person}, ${"a".repeat(64)})`;
    await remove("2026-12-26T12:00:00Z");

    await run("2027-06-26T12:00:00Z");
    expect(await sql`SELECT 1 FROM listings WHERE id = ${listing}`).toHaveLength(1);
    await run("2027-06-26T12:00:01Z");
    const [kept] = await sql`SELECT name, telegram_id::int, account_email, bio, image, telegram_handle, profile_answers, is_banned FROM users WHERE id = ${person}`;
    expect(kept).toEqual({ name: `Test ${person}`, telegram_id: 777001, account_email: "person@keep.example",
      bio: null, image: null, telegram_handle: null, profile_answers: {}, is_banned: true });
    expect(await memberRemoval(person)).toMatchObject({ cents: 1096, reason: "Repeated spam." });
    expect(await sql`SELECT 1 FROM housing_requests WHERE id = ${search}`).toHaveLength(0);
    expect((await sql`SELECT id_token FROM accounts WHERE user_id = ${person}`)[0].id_token).toBeNull();
    // Someone else's photo named in a draft is never touched.
    const tasks = await queued();
    expect(tasks).toEqual(expect.arrayContaining([`offer:${listing}`, `search:${search}`, upload(person, 1), upload(person, 2)]));
    expect(tasks).not.toContain(upload(other, 3));
    // The report outlives the post it was about.
    expect(await sql`SELECT listing_id, reported_member_id FROM reports WHERE reason = 'itest_keep spam'`)
      .toEqual([{ listing_id: null, reported_member_id: person }]);

    expect(await sql`SELECT 1 FROM identity_codes WHERE user_id = ${person}`).toHaveLength(1);

    // The block: neither the Telegram account nor the email address can open a second account.
    await expect(createUser(sql, "itest_keep_again", { telegramId: 777001 })).rejects.toThrow(/telegram_id/);
    expect((await requestAccountEmail(other, "person@keep.example")).status).toBe("unavailable");

    await run("2029-12-31T22:59:59Z");
    expect(await exists(person)).toBe(true);
    await run("2029-12-31T23:00:01Z");
    expect(await exists(person)).toBe(false);
  });

  it("leaves someone alone who was let back in, and forgets why they were removed", async () => {
    await sql`UPDATE users SET bio = 'Hello' WHERE id = ${person}`;
    await remove("2026-01-01T12:00:00Z");
    await changeMemberSuspension(person, owner, false, "Our mistake");
    expect(await sql`SELECT kind, details FROM membership_billing_events WHERE user_id = ${person}`)
      .toEqual([{ kind: "member-removal-reversed", details: { cents: 1096, refundId: "re_keep" } }]);
    await sql`UPDATE users SET last_seen_at = '2031-01-01T00:00:00Z' WHERE id = ${person}`;
    await run("2031-01-02T00:00:00Z");
    expect((await sql`SELECT bio FROM users WHERE id = ${person}`)[0].bio).toBe("Hello");
  });

  it("notes an applicant with the same name as a removed member without blocking them", async () => {
    await sql`UPDATE users SET name = 'Zoë  Müller' WHERE id = ${person}`;
    await sql`UPDATE users SET name = 'zoe muller', member_status = 'pending' WHERE id = ${other}`;
    expect((await removedMatches([other])).size).toBe(0);
    await remove("2026-12-26T12:00:00Z");
    expect((await removedMatches([other])).get(other)).toMatchObject([{ id: person, reason: "Repeated spam." }]);
    expect((await sql`SELECT is_banned FROM users WHERE id = ${other}`)[0].is_banned).toBe(false);
    await sql`UPDATE users SET name = 'Zoe' WHERE id = ${other}`;
    expect((await removedMatches([other])).size).toBe(0);
  });

  it("warns an unused account by email first and deletes it a month later unless they come back", async () => {
    await sql`UPDATE users SET last_seen_at = '2026-01-10T12:00:00Z', account_email = id || '@keep.example', account_email_verified_at = now() WHERE id IN (${person}, ${other})`;
    mail.sendAccountEmail.mockResolvedValue(false);
    await run("2028-02-01T00:00:00Z");
    expect(await exists(person)).toBe(true); // never without a warning that was sent
    mail.sendAccountEmail.mockClear().mockResolvedValue(true);
    await run("2028-02-01T00:00:00Z");
    expect(mail.sendAccountEmail.mock.calls.filter(call => String(call[1]).startsWith("itest_keep"))).toHaveLength(2);
    expect(mail.sendAccountEmail.mock.calls[0][3]).toContain("1 March 2028");
    await sql`UPDATE users SET last_seen_at = '2028-02-10T00:00:00Z' WHERE id = ${other}`;
    await run("2028-02-29T00:00:00Z");
    expect(await exists(person)).toBe(true);
    await run("2028-03-02T00:00:00Z");
    expect(await exists(person)).toBe(false);
    expect(await exists(other)).toBe(true);
  });

  it("never treats staff, paying or suspended members as unused", async () => {
    await sql`UPDATE users SET last_seen_at = '2020-01-01T00:00:00Z', inactivity_warned_at = '2021-12-01T00:00:00Z' WHERE id IN (${owner}, ${person}, ${other})`;
    await sql`INSERT INTO publishing_memberships (user_id, starts_at, ends_at, source, external_ref) VALUES (${person}, now() - interval '1 day', now() + interval '1 year', 'payment', 'itest_keep_ref')`;
    await sql`UPDATE users SET is_banned = true WHERE id = ${other}`;
    await run(new Date().toISOString());
    for (const id of [owner, person, other]) expect(await exists(id)).toBe(true);
  });

  it("deletes old drafts with their photos, except photos a post still uses", async () => {
    const listing = await createListing(sql, person, "published");
    await sql`INSERT INTO listing_photos (listing_id, r2_key, sort_order, created_at) VALUES (${listing}, ${upload(person, 1)}, 0, 0)`;
    await draft(person, 4, [upload(person, 1), upload(person, 2)], "2026-01-10T00:00:00Z");
    await draft(person, 5, [upload(person, 5)], "2026-06-10T00:00:00Z");
    await run("2027-01-10T00:00:01Z");
    expect((await sql`SELECT id FROM publishing_drafts WHERE owner_id = ${person}`).map(row => row.id)).toEqual([uuid(5)]);
    expect(await queued()).toEqual([upload(person, 2)]);
  });

  it("counts ended posts from the day they end, not from the last edit", async () => {
    const running = await createListing(sql, person, "published");
    const ended = await createListing(sql, person, "published");
    const search = await createRequest(sql, person, "open");
    await sql`UPDATE listings SET updated_at = 0 WHERE host_id = ${person}`;
    await sql`UPDATE listings SET status = 'archived' WHERE id = ${ended}`;
    await sql`UPDATE housing_requests SET status = 'found' WHERE id = ${search}`;
    const today = new Date();
    await runDataRetention(today);
    expect(await sql`SELECT 1 FROM listings WHERE host_id = ${person}`).toHaveLength(2);
    const later = new Date(today); later.setUTCFullYear(today.getUTCFullYear() + 1); later.setUTCDate(later.getUTCDate() + 2);
    await runDataRetention(later);
    expect((await sql`SELECT id FROM listings WHERE host_id = ${person}`).map(row => row.id)).toEqual([running]);
    expect(await sql`SELECT 1 FROM housing_requests WHERE id = ${search}`).toHaveLength(0);
    // Reopening a post starts the clock again.
    await sql`UPDATE listings SET status = 'archived' WHERE id = ${running}`;
    await sql`UPDATE listings SET status = 'published' WHERE id = ${running}`;
    expect((await sql`SELECT ended_at FROM listings WHERE id = ${running}`)[0].ended_at).toBeNull();
  });

  it("deletes solved messages, reports, forms and feedback on time and keeps open ones", async () => {
    const message = (status: string, resolved: string | null) => sql`INSERT INTO support_requests (id, reply_email, topic, message, status, resolved_at)
      VALUES (gen_random_uuid(), 'visitor@keep.example', 'general', ${status}, ${status}, ${resolved})`;
    await message("resolved", "2026-01-10T00:00:00Z");
    await message("new", null);
    const report = (reason: string, status: string, resolved: string | null) => sql`INSERT INTO reports (reporter_id, reported_member_id, member_report, reason, status, created_at, resolved_at)
      VALUES (null, ${person}, true, ${reason}, ${status}, 0, ${resolved ? Date.parse(resolved) : null})`;
    await report("itest_keep actioned", "actioned", "2026-03-01T00:00:00Z");
    await report("itest_keep dismissed", "dismissed", "2026-03-01T00:00:00Z");
    await report("itest_keep open", "open", null);
    await sql`INSERT INTO membership_declarations (id, kind, name, contract_ref, email, locale, submitted_at) VALUES ('itest_keep', 'cancel', 'Someone', 'ref', 'form@keep.example', 'en', '2026-03-01T00:00:00Z')`;
    const reasons = async () => (await sql`SELECT reason FROM reports WHERE reason LIKE 'itest_keep%' ORDER BY reason`).map(row => row.reason.slice(11));

    await run("2026-12-31T00:00:00Z");
    expect(await reasons()).toEqual(["actioned", "open"]);
    expect(await sql`SELECT 1 FROM support_requests WHERE reply_email = 'visitor@keep.example'`).toHaveLength(2);
    await run("2027-01-11T00:00:00Z");
    expect((await sql`SELECT status FROM support_requests WHERE reply_email = 'visitor@keep.example'`).map(row => row.status)).toEqual(["new"]);
    await run("2029-12-31T12:00:00Z");
    expect(await reasons()).toEqual(["actioned", "open"]);
    await run("2030-01-01T12:00:00Z");
    expect(await reasons()).toEqual(["open"]);
    expect(await sql`SELECT 1 FROM membership_declarations WHERE id = 'itest_keep'`).toHaveLength(1);
    await run("2033-01-01T12:00:00Z");
    expect(await sql`SELECT 1 FROM membership_declarations WHERE id = 'itest_keep'`).toHaveLength(0);
  });

  it("lets only HQ entries past their three years go", async () => {
    await sql`INSERT INTO hq_audit (actor_id, action, created_at) VALUES ('itest_keep', 'old', now() - interval '5 years'), ('itest_keep', 'recent', now())`;
    await expect(sql`DELETE FROM hq_audit WHERE actor_id = 'itest_keep' AND action = 'recent'`).rejects.toThrow(/three years/);
    await expect(sql`UPDATE hq_audit SET reason = 'x' WHERE actor_id = 'itest_keep'`).rejects.toThrow(/append-only/);
    const result = await runDataRetention();
    expect(result.failed).toEqual([]);
    expect((await sql`SELECT action FROM hq_audit WHERE actor_id = 'itest_keep' AND created_at < now() - interval '4 years'`)).toHaveLength(0);
    expect(await sql`SELECT 1 FROM hq_audit WHERE actor_id = 'system' AND action = 'data-clean-up' AND reason LIKE '%hq-log%'`).not.toHaveLength(0);
  });

  it("keeps contract emails and deletes draft photos when an account is deleted", async () => {
    const letter = (key: string, kind: string, sent: string | null) => sql`INSERT INTO membership_billing_mail (key, user_id, kind, period_at, payload, sent_at)
      VALUES (${"itest_keep:" + key}, ${person}, ${kind}, now(), ${sql.json({ subject: key, text: "Text of " + key, recipient: "person@keep.example" })}, ${sent})`;
    await letter("contract", "contract", "2026-02-01T00:00:00Z");
    await letter("notice", "publishing-notice", "2026-02-01T00:00:00Z");
    await letter("unsent", "refund", null);
    await sql`INSERT INTO membership_billing_mail (key, user_id, kind, period_at, payload, sent_at) VALUES ('member-removed:itest_keep', ${person}, 'publishing-notice', now(),
      ${sql.json({ subject: "removed", text: "Why", recipient: "person@keep.example" })}, '2026-02-01T00:00:00Z')`;
    await draft(person, 2, [upload(person, 2), upload(other, 3)], new Date().toISOString());
    expect(await deleteAccount(person)).toMatchObject({ deleted: true, stillQueued: 0 });
    expect(tg.r2Deletes.slice(0, -1).sort()).toEqual([400, 800].map(width => `photos-bucket/resized/${width}/${upload(person, 2)}`));
    expect(tg.r2Deletes.at(-1)).toBe(`photos-bucket/${upload(person, 2)}`);
    expect(await sql`SELECT kind, subject, body FROM kept_contract_emails WHERE recipient = 'person@keep.example' ORDER BY subject`).toEqual([
      { kind: "contract", subject: "contract", body: "Text of contract" },
      { kind: "publishing-notice", subject: "removed", body: "Why" },
    ]);
    await run("2032-12-31T12:00:00Z");
    expect(await sql`SELECT 1 FROM kept_contract_emails WHERE recipient = 'person@keep.example'`).toHaveLength(2);
    await run("2033-01-01T12:00:00Z");
    expect(await sql`SELECT 1 FROM kept_contract_emails WHERE recipient = 'person@keep.example'`).toHaveLength(0);
  });

  it("finds photos without an account and deletes them only in the bucket it was given", async () => {
    const deletes: string[] = [];
    const entry = (key: string, at: string) => `<Contents><Key>${key}</Key><LastModified>${at}</LastModified></Contents>`;
    vi.stubGlobal("fetch", vi.fn(async (input: Request | string) => {
      const request = input instanceof Request ? input : new Request(input);
      if (request.method === "DELETE") { deletes.push(new URL(request.url).pathname); return new Response(null, { status: 204 }); }
      const second = new URL(request.url).searchParams.has("start-after");
      return new Response(second
        ? `<ListBucketResult>${entry(upload("gone", 2), "2026-01-01T00:00:00Z")}<IsTruncated>false</IsTruncated></ListBucketResult>`
        : `<ListBucketResult>${entry(upload("gone", 1), new Date().toISOString())}${entry(upload(person, 1), "2026-01-01T00:00:00Z")}<IsTruncated>true</IsTruncated></ListBucketResult>`);
    }));
    expect(await leftoverPhotos()).toEqual({ bucket: "photos-bucket", stored: 3, keys: [upload("gone", 2)] });
    await runDataRetention();
    expect(deletes).toEqual([]);
    vi.stubEnv("DATA_RETENTION_PHOTO_BUCKET", "photos-bucket");
    expect((await runDataRetention()).counts["leftover-photos"]).toBe(1);
    expect(deletes.sort()).toEqual(["resized/400/", "resized/800/", ""].map(folder => `/photos-bucket/${folder}${upload("gone", 2)}`));
  });

  it("reminds HQ of a suspension after three months and does nothing by itself", async () => {
    await changeMemberSuspension(person, owner, true, "Checking");
    const later = new Date(); later.setUTCMonth(later.getUTCMonth() + 3); later.setUTCDate(later.getUTCDate() + 4);
    expect((await longSuspensions()).map(row => row.id)).not.toContain(person);
    expect((await longSuspensions(later)).map(row => row.id)).toContain(person);
    await runDataRetention(later);
    expect(await exists(person)).toBe(true);
  });
});
