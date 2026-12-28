import { runSearch } from "@/lib/search";
import { getListing } from "@/lib/listings";
import { bestHomeFit, personDetailFit } from "@/lib/detail-fit";
import { criteriaForListing } from "@/lib/people-search";
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from "vitest";
import { cleanup, createListing as createFixtureListing, createUser, hasTestDatabase, testSql } from "@/test/db-fixtures";
import { getRequest, changeSearchPeriod, requestToSearch, saveRequest, updateRequest } from "@/lib/requests";
import { deleteOwnPost } from "@/lib/reported-post";
import { todayInBerlin, fromDayNumber } from "@/lib/dates";
import { notifyListingMatches, sendDailyMatchNotifications, trackOfferMatchEdit } from "@/lib/match-notifications";
import { searchAlertFields } from "@/lib/search-alert-settings";
import type { RequestInput } from "@/lib/validation";
import type { MatchNotificationMode } from "@/lib/match-notification-preference";
import { TelegramError, TelegramUnreachableError } from "@/lib/telegram-api";
import { withPostOwnerLock, type Tx } from "@/lib/post-limits";
import { stopSearchAlerts } from "@/lib/search-alert-consent";
import { SEARCH_ALERT_CONSENT } from "@/lib/match-notification-preference";
import { searchAlertOptions, searchAlertPreferenceAllowed } from "@/lib/search-alert-settings";
import { availabilityBlocks, listings, users } from "@/db/schema";
import { getDb } from "@/db";
import { eq } from "drizzle-orm";

const { exchangeRateSnapshot } = vi.hoisted(() => ({ exchangeRateSnapshot: vi.fn() }));
vi.mock("@/lib/frankfurter-rates", () => ({ exchangeRateSnapshot }));

const deliveries: { chat_id: number; text: string; link_preview_options?: { is_disabled: boolean }; reply_markup?: unknown }[] = [];
const failures = new Map<number, Error>();
const allowedChats = new Set<number>();
const unexpected: string[] = [];
const testToken = "777777777:fixture-only";

async function captureTelegram(input: string | URL | Request, init?: RequestInit) {
  const url = input.toString();
  const body = JSON.parse(String(init?.body)) as (typeof deliveries)[number];
  // Text messages only: a photo endpoint here fails the test.
  if (url !== `https://api.telegram.org/bot${testToken}/sendMessage` || !allowedChats.has(body.chat_id)) {
    unexpected.push("Unexpected notification endpoint or recipient");
    throw new Error("Unapproved delivery in the test");
  }
  deliveries.push(body);
  const failure = failures.get(body.chat_id);
  if (failure instanceof TelegramError) return Response.json({
    ok: false, description: failure.description, error_code: failure.code,
    parameters: { retry_after: failure.retryAfter },
  }, { status: failure.code ?? 400 });
  if (failure) throw failure;
  return Response.json({ ok: true, result: { message_id: deliveries.length } });
}

const db = hasTestDatabase ? testSql() : null;
const host = "itest_notify_host";
const today = todayInBerlin();

beforeAll(async () => { if (db) await createUser(db, host); });
beforeEach(() => {
  deliveries.length = 0;
  unexpected.length = 0;
  failures.clear();
  exchangeRateSnapshot.mockReset();
  vi.stubEnv("SEARCH_ALERT_TEST_CHAT_IDS", [...allowedChats].join(","));
  vi.stubEnv("BETTER_AUTH_URL", "http://localhost:4000");
  vi.stubEnv("BETTER_AUTH_SECRET", "fixture-only-secret-for-alert-links");
  vi.stubEnv("TELEGRAM", "on");
  vi.stubEnv("TELEGRAM_BOT_TOKEN", testToken);
  vi.stubGlobal("fetch", captureTelegram);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  expect(unexpected).toEqual([]);
});
afterAll(async () => { if (db) { await cleanup(db); await db.end(); } });

async function createListing(sql: NonNullable<typeof db>, hostId: string, status: string, title?: string) {
  const id = await createFixtureListing(sql, hostId, status, title);
  await sql`UPDATE listings SET max_guests = 2 WHERE id = ${id}`;
  return id;
}

function searchInput(mode: MatchNotificationMode, overrides: { withPets?: boolean; start?: number; end?: number } = {}): RequestInput {
  return {
    checkIn: fromDayNumber(today + (overrides.start ?? 12)), checkOut: fromDayNumber(today + (overrides.end ?? 32)),
    city: "Berlin", country: "DE", cityLat: 52.52, cityLng: 13.405,
    datesFlexible: false, guests: 1, areas: [], roomType: "either", note: null,
    withPets: overrides.withPets ?? false, withChildren: false, maxBudgetCents: 5000, budgetPeriod: "night",
    needsAnmeldung: false, flintaOnly: false, swapListingId: null, matchNotificationMode: mode,
    matchNotificationTransport: mode === "off" ? null : "telegram",
  };
}

async function search(owner: string, mode: MatchNotificationMode, overrides?: Parameters<typeof searchInput>[1]) {
  return saveRequest(searchInput(mode, overrides), owner);
}

async function member(suffix: string, telegramId: number, status: "ok" | "blocked" | "unknown" = "ok") {
  allowedChats.add(telegramId);
  vi.stubEnv("SEARCH_ALERT_TEST_CHAT_IDS", [...allowedChats].join(","));
  const id = "itest_notify_" + suffix;
  await createUser(db!, id, { telegramId });
  await db!`UPDATE users SET bot_dm_status = ${status} WHERE id = ${id}`;
  await db!`INSERT INTO publishing_memberships (user_id, starts_at, ends_at, source)
    VALUES (${id}, now() - interval '1 day', now() + interval '1 year', 'payment')`;
  return id;
}

function messages(chatId: number) {
  return deliveries.filter(params => params.chat_id === chatId).map(params => params.text);
}

function actionUrl(chatId: number, index = 0) {
  const params = deliveries.filter(delivery => delivery.chat_id === chatId)[index];
  const markup = params.reply_markup as { inline_keyboard: { url: string }[][] };
  return markup.inline_keyboard[0][0].url;
}

it.skipIf(!hasTestDatabase)("sends one confirmed DM to opted-in instant searches and ignores unchanged offers", async () => {
  const subscribed = await member("instant", 891001);
  const off = await member("off", 891002);
  const first = await search(subscribed, "instant");
  const second = await search(subscribed, "instant", { start: 13 });
  await search(off, "off");
  const offer = await createListing(db!, host, "published", "One instant offer");
  await Promise.all([notifyListingMatches(offer), notifyListingMatches(offer)]);
  expect(messages(891001)).toHaveLength(1);
  expect(actionUrl(891001)).toContain(`/listing/${offer}`);
  expect(messages(891001)[0]).toContain("Matches your saved search criteria.");
  expect(messages(891002)).toEqual([]);
  await db!`UPDATE housing_requests SET match_notification_mode = 'daily' WHERE id IN (${first}, ${second})`;
  await sendDailyMatchNotifications();
  expect(messages(891001)).toHaveLength(1);
  await db!`UPDATE listings SET title = 'Only cosmetics changed' WHERE id = ${offer}`;
  await notifyListingMatches(offer);
  expect(messages(891001)).toHaveLength(1);
});

async function editForAlert(offer: number, change: (tx: Tx) => Promise<unknown>) {
  await getDb().transaction(async tx => {
    await tx.select({ id: listings.id }).from(listings).where(eq(listings.id, offer)).for("update");
    const record = await trackOfferMatchEdit(tx, offer, host);
    await change(tx);
    await record();
  });
}

it.skipIf(!hasTestDatabase)("keeps alerts from before there were channels on, by Telegram", async () => {
  const earlier = await member("earlier", 891903);
  const off = await member("earlier_off", 891904);
  const id = await search(earlier, "instant");
  const silent = await search(off, "off");
  await db!`UPDATE housing_requests SET match_notification_transport = NULL WHERE id = ${id}`;
  await notifyListingMatches(await createListing(db!, host, "published", "New after the move"));
  expect(messages(891903)).toHaveLength(1);
  expect(messages(891904)).toEqual([]);
  expect((await getRequest(id))?.matchNotificationTransport).toBe("telegram");
  expect((await getRequest(silent))?.matchNotificationTransport).toBeNull();
});

it.skipIf(!hasTestDatabase)("does not announce an already qualifying offer after an edit", async () => {
  const owner = await member("already-fits", 891074);
  const offer = await createListing(db!, host, "published", "Already within budget");
  await db!`UPDATE listings SET created_at = 1, match_changed_at = 1 WHERE id = ${offer}`;
  await search(owner, "instant", { start: 17, end: 27 });
  await editForAlert(offer, tx => tx.update(listings).set({ priceNightCents: 2800, pricePerNightCents: 2800 })
    .where(eq(listings.id, offer)));
  await notifyListingMatches(offer, true);
  await sendDailyMatchNotifications();
  expect(messages(891074)).toEqual([]);
});

it.skipIf(!hasTestDatabase)("sends once when a pre-existing out-of-budget offer becomes affordable", async () => {
  const owner = await member("new-price", 891071);
  const off = await member("new-price-off", 891072);
  const offer = await createListing(db!, host, "published", "Reduced price");
  await db!`UPDATE listings SET created_at = 1, match_changed_at = 1 WHERE id = ${offer}`;
  await search(owner, "instant");
  await search(off, "off");
  await db!`UPDATE listings SET price_night_cents = 6000, price_per_night_cents = 6000 WHERE id = ${offer}`;
  await notifyListingMatches(offer);
  expect(messages(891071)).toEqual([]);

  await editForAlert(offer, tx => tx.update(listings).set({ priceNightCents: 4000, pricePerNightCents: 4000 })
    .where(eq(listings.id, offer)));
  await Promise.all([notifyListingMatches(offer, true), notifyListingMatches(offer, true)]);
  expect(messages(891071)).toHaveLength(1);
  expect(actionUrl(891071)).toContain(`/listing/${offer}`);
  expect(messages(891072)).toEqual([]);

  await db!`UPDATE listings SET price_night_cents = 3900, price_per_night_cents = 3900 WHERE id = ${offer}`;
  await notifyListingMatches(offer);
  await sendDailyMatchNotifications();
  expect(messages(891071)).toHaveLength(1);
});

it.skipIf(!hasTestDatabase)("includes a pre-existing offer with newly qualifying availability once in the daily digest", async () => {
  const owner = await member("new-dates", 891073);
  const offer = await createListing(db!, host, "published", "Newly available");
  await db!`UPDATE listings SET created_at = 1, match_changed_at = 1 WHERE id = ${offer}`;
  await db!`UPDATE availability_blocks SET end_day = ${today + 22} WHERE listing_id = ${offer}`;
  await search(owner, "daily");
  await sendDailyMatchNotifications();
  expect(messages(891073)).toEqual([]);

  await editForAlert(offer, async tx => {
    await tx.update(availabilityBlocks).set({ endDay: today + 140 }).where(eq(availabilityBlocks.listingId, offer));
    await tx.update(listings).set({ matchChangedAt: Date.now() }).where(eq(listings.id, offer));
  });
  await notifyListingMatches(offer);
  expect(messages(891073)).toEqual([]);
  await sendDailyMatchNotifications();
  await sendDailyMatchNotifications();
  expect(messages(891073)).toHaveLength(1);
  expect(actionUrl(891073)).toContain(`/listing/${offer}`);
});

it.skipIf(!hasTestDatabase)("records only the searches that new dates make the offer fit", async () => {
  const owner = await member("edit-group", 891075);
  const offer = await createListing(db!, host, "published", "Longer dates");
  await db!`UPDATE availability_blocks SET end_day = ${today + 22} WHERE listing_id = ${offer}`;
  await search(owner, "daily", { start: 12, end: 20 });
  const newlyFits = await search(owner, "daily", { start: 12, end: 32 });
  await search(owner, "daily", { start: 12, end: 200 });
  await editForAlert(offer, tx => tx.update(availabilityBlocks).set({ endDay: today + 40 }).where(eq(availabilityBlocks.listingId, offer)));
  const recorded = await db!`SELECT request_id FROM match_notification_edit_matches
    WHERE listing_id = ${offer} AND request_id IN (SELECT id FROM housing_requests WHERE seeker_id = ${owner})`;
  expect(recorded.map(row => row.request_id)).toEqual([newlyFits]);
});

it.skipIf(!hasTestDatabase)("sends one daily summary for overlapping searches and excludes partial availability", async () => {
  const owner = await member("digest", 891003);
  await search(owner, "daily", { end: 29 });
  await search(owner, "daily", { start: 14, end: 29 });
  const near = await createListing(db!, host, "published", "One partial offer");
  await db!`UPDATE availability_blocks SET end_day = ${today + 28} WHERE listing_id = ${near}`;
  await sendDailyMatchNotifications();
  expect(messages(891003)).toEqual([]);
  const offer = await createListing(db!, host, "published", "One qualifying offer");
  const later = await createListing(db!, host, "published", "Later qualifying offer");
  await db!`UPDATE listings SET created_at = created_at + 1000 WHERE id = ${later}`;
  await notifyListingMatches(offer);
  expect(messages(891003)).toEqual([]);
  await sendDailyMatchNotifications();
  await sendDailyMatchNotifications();
  const [digest] = messages(891003);
  expect(messages(891003)).toHaveLength(1);
  expect(deliveries.find(row => row.chat_id === 891003)?.link_preview_options).toEqual({ is_disabled: true });
  expect(digest).not.toContain("One partial offer");
  expect(digest.split("One qualifying offer")).toHaveLength(2);
  expect(digest.indexOf("Later qualifying offer")).toBeLessThan(digest.indexOf("One qualifying offer"));
  expect(digest).toContain(`/listing/${offer}`);
});

it.skipIf(!hasTestDatabase)("rechecks an offer after a hard eligibility change and excludes disconnected or ineligible searches", async () => {
  const newMatch = await member("pet", 891004);
  const disconnected = await member("disconnected", 891005, "blocked");
  const paused = await member("paused", 891006);
  const completed = await member("completed", 891007);
  const rejected = await member("rejected", 891008);
  await search(newMatch, "instant", { withPets: true });
  await search(disconnected, "instant");
  const pausedSearch = await search(paused, "instant");
  const completedSearch = await search(completed, "instant");
  await search(rejected, "instant");
  await db!`UPDATE housing_requests SET status = 'paused' WHERE id = ${pausedSearch}`;
  await db!`UPDATE housing_requests SET status = 'found' WHERE id = ${completedSearch}`;
  await db!`UPDATE users SET member_status = 'rejected' WHERE id = ${rejected}`;
  const offer = await createListing(db!, host, "published", "An updated offer");
  await notifyListingMatches(offer);
  for (let id = 891004; id <= 891008; id++) expect(messages(id)).toEqual([]);
  await db!`UPDATE listings SET pets_allowed = true WHERE id = ${offer}`;
  await notifyListingMatches(offer);
  expect(messages(891004)).toHaveLength(1);
  for (let id = 891005; id <= 891008; id++) expect(messages(id)).toEqual([]);
});

it.skipIf(!hasTestDatabase)("matches remaining requested dates and stops after the whole search is found", async () => {
  const owner = await member("partial", 891009);
  const id = await search(owner, "instant");
  await withPostOwnerLock(owner, tx => changeSearchPeriod(id, owner, "cover", { startDay: today + 12, endDay: today + 22 }, tx));
  const offer = await createListing(db!, host, "published");
  await db!`UPDATE availability_blocks SET start_day = ${today + 22} WHERE listing_id = ${offer}`;
  await notifyListingMatches(offer);
  expect(messages(891009)).toHaveLength(1);
  expect(messages(891009)[0]).toContain("Berlin");
  expect((await getRequest(id))?.status).toBe("open");
  await withPostOwnerLock(owner, tx => changeSearchPeriod(id, owner, "cover_all", null, tx));
  const later = await createListing(db!, host, "published");
  await notifyListingMatches(later);
  expect(messages(891009)).toHaveLength(1);
  await withPostOwnerLock(owner, tx => changeSearchPeriod(id, owner, "restore", { startDay: today + 22, endDay: today + 32 }, tx));
  await notifyListingMatches(later);
  expect(messages(891009)).toHaveLength(2);
  expect(actionUrl(891009, 1)).toContain(`/listing/${later}`);
});

it.skipIf(!hasTestDatabase)("retries explicit delivery failures and holds ambiguous sends", async () => {
  const retryOwner = await member("retry", 891010);
  await search(retryOwner, "instant");
  const offer = await createListing(db!, host, "published");
  failures.set(891010, new TelegramError("sendMessage", "rate limited", 429, 1));
  await notifyListingMatches(offer);
  await notifyListingMatches(offer);
  expect(messages(891010)).toHaveLength(1);
  await db!`UPDATE match_notification_deliveries SET retry_at = now() - interval '1 second'
    WHERE member_id = ${retryOwner} AND state = 'retry'`;
  failures.delete(891010);
  await notifyListingMatches(offer);
  expect(messages(891010)).toHaveLength(2);

  const unknownOwner = await member("uncertain", 891011);
  await search(unknownOwner, "instant");
  const uncertain = await createListing(db!, host, "published");
  failures.set(891011, new TelegramUnreachableError("sendMessage", new Error("timeout")));
  await notifyListingMatches(uncertain);
  await notifyListingMatches(uncertain);
  expect(messages(891011)).toHaveLength(1);
});


it.skipIf(!hasTestDatabase)("only notifies a cross-currency exact fit when a current rate is available", async () => {
  const owner = await member("currency", 891021);
  await search(owner, "instant");
  const offer = await createListing(db!, host, "published", "GBP test offer");
  await db!`UPDATE listings SET currency = 'GBP', price_night_cents = 3000,
    price_week_cents = NULL, price_month_cents = NULL, price_per_night_cents = 3000 WHERE id = ${offer}`;

  exchangeRateSnapshot.mockResolvedValue(null);
  await notifyListingMatches(offer);
  expect(messages(891021)).toHaveLength(0);

  exchangeRateSnapshot.mockResolvedValue({
    source: "Frankfurter / ECB",
    rates: { GBP: { referenceDate: fromDayNumber(today - 8), rate: .8 } },
  });
  await notifyListingMatches(offer);
  expect(messages(891021)).toHaveLength(0);

  exchangeRateSnapshot.mockResolvedValue({
    source: "Frankfurter / ECB",
    rates: { GBP: { referenceDate: fromDayNumber(today), rate: .8 } },
  });
  await Promise.all([notifyListingMatches(offer), notifyListingMatches(offer)]);
  expect(messages(891021)).toHaveLength(1);
  expect(messages(891021)[0]).toContain("£30");
  expect(messages(891021)[0]).toContain("£600 for your requested 20-night stay");
});

it.skipIf(!hasTestDatabase)("classifies the same offer across search, both detail directions and controlled delivery", async () => {
  const owner = await member("certainty", 891025);
  const id = await search(owner, "instant");
  const offer = await createListing(db!, host, "published", "One provisional offer");
  let request = (await getRequest(id))!;
  const website = async () => {
    const home = (await getListing(offer))!;
    return {
      found: await runSearch({ ...requestToSearch(request), candidateListingId: offer }),
      offerFit: bestHomeFit(home, [request])?.fit,
      seekerFit: personDetailFit(request, criteriaForListing(home)),
    };
  };

  await db!`UPDATE listings SET max_guests = NULL WHERE id = ${offer}`;
  let result = await website();
  expect(result.found.exact).toHaveLength(0);
  expect(result.found.unconfirmed?.map(listing => listing.id)).toEqual([offer]);
  expect(result.offerFit).toMatchObject({ unknown: true });
  expect(result.seekerFit).toMatchObject({ unknown: true });
  await notifyListingMatches(offer);
  expect(messages(891025)).toEqual([]);

  await db!`UPDATE listings SET max_guests = 2 WHERE id = ${offer}`;
  await db!`INSERT INTO flexible_days (listing_id, day) VALUES (${offer}, ${today + 16})`;
  result = await website();
  expect(result.found.exact).toHaveLength(0);
  expect(result.found.unconfirmed?.[0].flexibleNights).toBe(1);
  expect(result.offerFit).toMatchObject({ unknown: true });
  expect(result.seekerFit).toMatchObject({ unknown: true });
  await notifyListingMatches(offer);
  expect(messages(891025)).toEqual([]);

  await db!`UPDATE listings SET status = 'paused' WHERE id = ${offer}`;
  expect((await website()).found.unconfirmed).toBeUndefined();
  await notifyListingMatches(offer);
  expect(messages(891025)).toEqual([]);
  await db!`UPDATE listings SET status = 'published', one_time_mandatory_cost_cents = 5000, deposit_cents = 90000 WHERE id = ${offer}`;
  await db!`DELETE FROM flexible_days WHERE listing_id = ${offer}`;
  await db!`UPDATE housing_requests SET areas = ARRAY['Kreuzberg', 'Neukölln'] WHERE id = ${id}`;
  request = (await getRequest(id))!;
  for (const district of [null, "Mitte"]) {
    await db!`UPDATE listings SET city = 'Berlin', neighbourhood = ${district} WHERE id = ${offer}`;
    result = await website();
    expect(result.found.exact).toHaveLength(0);
    expect(result.found.unconfirmed?.[0].neighbourhoodFit).toBe(district ? "outside" : "unknown");
    expect(result.offerFit?.percent).toBe(99);
    expect(result.seekerFit?.percent).toBe(99);
    await notifyListingMatches(offer);
    expect(messages(891025)).toEqual([]);
  }
  await db!`UPDATE listings SET neighbourhood = 'Neukölln' WHERE id = ${offer}`;
  result = await website();
  expect(result.found.exact.map(listing => listing.id)).toEqual([offer]);
  expect(result.offerFit?.percent).toBe(100);
  expect(result.seekerFit?.percent).toBe(100);
  await Promise.all([notifyListingMatches(offer), notifyListingMatches(offer)]);
  expect(messages(891025)).toHaveLength(1);
  expect(messages(891025)[0]).toContain("€30");
  expect(messages(891025)[0]).toContain("€650 for your requested 20-night stay");
});

it.skipIf(!hasTestDatabase)("requires a delivery channel and sends a deduplicated email digest to a verified allowlisted recipient", async () => {
  const owner = await member("email", 891044);
  const address = "search-alert@example.test";
  await db!`UPDATE users SET account_email = ${address}, account_email_verified_at = now() WHERE id = ${owner}`;
  vi.stubEnv("SEARCH_ALERT_TEST_EMAILS", address);
  vi.stubEnv("MEMBERSHIP_TEST_EMAILS", address);
  vi.stubEnv("ZEPTOMAIL_SEND_TOKEN", "synthetic-only");
  const mail: { subject: string; htmlbody: string; textbody: string; idempotency_key: string }[] = [];
  let retry = true;
  vi.stubGlobal("fetch", async (input: string | URL | Request, init?: RequestInit) => {
    if (input.toString() !== "https://cpaas.zoho.eu/v1.1/email") return captureTelegram(input, init);
    const payload = JSON.parse(String(init?.body));
    expect(payload.to[0].email_address.address).toBe(address);
    expect(payload.htmlbody).toContain('src="cid:simbacasa-wordmark"');
    expect(payload.inline_images).toEqual([
      { cid: "simbacasa-wordmark", name: "wordmark.png", mime_type: "image/png", content: expect.any(String) },
      { cid: "simbacasa-illustration", name: expect.stringMatching(/^search-alert-.+\.png$/), mime_type: "image/png", content: expect.any(String) },
    ]);
    expect(Buffer.from(payload.inline_images[0].content, "base64").subarray(1, 4).toString()).toBe("PNG");
    mail.push(payload);
    if (retry) return Response.json({ error: { code: "TM_5001", details: [{ code: "LE_102" }] } }, { status: 500 });
    return Response.json({ request_id: "synthetic-delivery" });
  });
  const primary = await search(owner, "off");
  const overlapping = await search(owner, "off");
  // A legacy frequency lacks explicit channel consent.
  await db!`UPDATE housing_requests SET match_notification_mode = 'daily', match_notification_since = 1 WHERE id = ${primary}`;
  const offer = await createListing(db!, host, "published", "One email offer");
  await db!`INSERT INTO listing_photos (listing_id, r2_key, sort_order, created_at)
    VALUES (${offer}, 'samples/homes/altbau-main.jpg', 0, 0)`;
  await sendDailyMatchNotifications();
  expect(mail).toHaveLength(0);
  await db!`UPDATE housing_requests SET match_notification_mode = 'daily', match_notification_since = (SELECT created_at FROM listings WHERE id = ${offer}),
    match_notification_transport = 'both' WHERE id IN (${primary}, ${overlapping})`;
  await sendDailyMatchNotifications();
  expect(mail).toHaveLength(1);
  await sendDailyMatchNotifications();
  expect(mail).toHaveLength(1);
  retry = false;
  await db!`UPDATE match_notification_deliveries SET retry_at = now() - interval '1 second' WHERE member_id = ${owner}`;
  await db!`UPDATE billing_email_dispatches SET retry_at = now() - interval '1 second' WHERE key IN
    (SELECT 'search-alert:' || id FROM match_notification_deliveries WHERE member_id = ${owner})`;
  await sendDailyMatchNotifications();
  await sendDailyMatchNotifications();
  expect(mail).toHaveLength(2);
  expect(mail[1].idempotency_key).toBe(mail[0].idempotency_key);
  expect(mail[1].subject).toMatch(/^A home matching your search in /u);
  expect(mail[1].htmlbody).toContain("/search-alerts/stop?token=");
  expect(mail[1].textbody).toContain("Based on your home search for");
  expect(mail[1].htmlbody).not.toMatch(/shared-cover|api\/sharing|altbau-main/);
  expect(mail[1].htmlbody).toContain("See all matching homes");
  expect(mail[1].htmlbody).toContain("/my-posts");
  expect(mail[1].textbody.split(`/listing/${offer}`)).toHaveLength(2);
  expect(messages(891044)).toHaveLength(1);
  await db!`DELETE FROM housing_requests WHERE id = ${primary}`;
  await db!`UPDATE housing_requests SET match_notification_mode = 'instant', match_notification_transport = 'telegram' WHERE id = ${overlapping}`;
  await notifyListingMatches(offer);
  expect(messages(891044)).toHaveLength(1);
  await db!`DELETE FROM billing_email_dispatches WHERE key IN
    (SELECT 'search-alert:' || id FROM match_notification_deliveries WHERE member_id = ${owner})`;
});


it.skipIf(!hasTestDatabase)("uses edited search criteria and never sends after opt-out, expiry or deletion", async () => {
  const owner = await member("edited-and-disabled", 891051);
  const expiredOwner = await member("expired", 891052);
  const deletedOwner = await member("deleted", 891053);
  const edited = await search(owner, "instant");
  const expired = await search(expiredOwner, "instant");
  const deleted = await search(deletedOwner, "instant");
  await db!`UPDATE housing_requests SET check_in = ${today - 16}, check_out = ${today - 1} WHERE id = ${expired}`;
  expect(await deleteOwnPost("search", deleted, deletedOwner)).toBe(true);

  // The unedited €50/night preference would qualify. The new budget must win.
  await withPostOwnerLock(owner, tx => updateRequest(edited, { ...searchInput("instant"), maxBudgetCents: 2000 }, owner, tx));
  const tooExpensive = await createListing(db!, host, "published", "Outside the edited budget");
  await notifyListingMatches(tooExpensive);
  for (const id of [891051, 891052, 891053]) expect(messages(id)).toEqual([]);

  await withPostOwnerLock(owner, tx => updateRequest(edited, { ...searchInput("instant"), maxBudgetCents: 3500 }, owner, tx));
  const fits = await createListing(db!, host, "published", "Inside the edited budget");
  await notifyListingMatches(fits);
  expect(messages(891051)).toHaveLength(1);
  expect(messages(891051)[0]).toContain("Inside the edited budget");

  await withPostOwnerLock(owner, tx => updateRequest(edited, searchInput("off"), owner, tx));
  expect(await getRequest(edited)).toMatchObject(searchAlertFields("off", null));
  const afterOptOut = await createListing(db!, host, "published", "Published after opt-out");
  await notifyListingMatches(afterOptOut);
  await sendDailyMatchNotifications();
  expect(messages(891051)).toHaveLength(1);
  expect(messages(891052)).toEqual([]);
  expect(messages(891053)).toEqual([]);
});

it.skipIf(!hasTestDatabase)("renders the instant email with priced stay and separate deposit on hosted staging, to anyone who asked", async () => {
  const owner = await member("instant-email", 891054);
  const address = "instant-alert@example.test";
  await db!`UPDATE users SET name = 'Anna Example', account_email = ${address}, account_email_verified_at = now() WHERE id = ${owner}`;
  vi.stubEnv("SEARCH_ALERT_TEST_EMAILS", address);
  vi.stubEnv("MEMBERSHIP_TEST_EMAILS", address);
  vi.stubEnv("ZEPTOMAIL_SEND_TOKEN", "synthetic-only");
  const mail: { subject: string; htmlbody: string; textbody: string }[] = [];
  vi.stubGlobal("fetch", async (input: string | URL | Request, init?: RequestInit) => {
    if (input.toString() !== "https://cpaas.zoho.eu/v1.1/email") return captureTelegram(input, init);
    const payload = JSON.parse(String(init?.body));
    expect(payload.to[0].email_address.address).toBe(address);
    mail.push(payload);
    return Response.json({ request_id: "synthetic-instant-delivery" });
  });
  await saveRequest({ ...searchInput("instant"), matchNotificationTransport: "email" }, owner);
  const offer = await createListing(db!, host, "published", "Light-filled Berlin apartment");
  await db!`UPDATE listings SET deposit_cents = 25000, one_time_mandatory_cost_cents = 5000 WHERE id = ${offer}`;
  // Someone's own computer writes only to its test recipients. Staging and production need no setting.
  for (const name of ["SEARCH_ALERT_TEST_EMAILS", "MEMBERSHIP_TEST_EMAILS"]) vi.stubEnv(name, undefined);
  await notifyListingMatches(offer);
  expect(mail).toHaveLength(0);
  vi.stubEnv("VERCEL_ENV", "preview");
  await Promise.all([notifyListingMatches(offer), notifyListingMatches(offer)]);
  expect(mail).toHaveLength(1);
  expect(mail[0].subject).toBe("A home matching your search in Berlin");
  expect(mail[0].htmlbody).toContain("A home matching your search in Berlin.");
  expect(mail[0].textbody).toContain("Based on your home search for");
  expect(mail[0].textbody).toContain("€650 total");
  expect(mail[0].textbody).toContain("Refundable deposit: €250");
  expect(mail[0].textbody).toMatch(/Turn off alerts: \S+\/search-alerts\/stop\?token=\d+\.[\w-]{43}/);
  await db!`DELETE FROM billing_email_dispatches WHERE key IN
    (SELECT 'search-alert:' || id FROM match_notification_deliveries WHERE member_id = ${owner})`;
});

it.skipIf(!hasTestDatabase)("is for paying members only: checked when saving and again when sending", async () => {
  const owner = await member("paying", 891061);
  const load = async () => (await getDb().select().from(users).where(eq(users.id, owner)))[0];
  expect(await searchAlertPreferenceAllowed(await load(), "instant", "telegram")).toBe(true);
  await search(owner, "instant");
  await search(owner, "daily");

  await db!`UPDATE publishing_memberships SET ends_at = now() - interval '1 minute' WHERE user_id = ${owner}`;
  // Someone without a membership still gets the section, so the page can invite them, but can only switch alerts off.
  expect(await searchAlertOptions(await load())).toMatchObject({ membership: false });
  expect(await searchAlertPreferenceAllowed(await load(), "instant", "telegram")).toBe(false);
  expect(await searchAlertPreferenceAllowed(await load(), "off", null)).toBe(true);
  const missed = await createListing(db!, host, "published", "While the membership was over");
  await notifyListingMatches(missed);
  await sendDailyMatchNotifications();
  expect(messages(891061)).toEqual([]);

  await db!`UPDATE publishing_memberships SET ends_at = now() + interval '1 year' WHERE user_id = ${owner}`;
  await notifyListingMatches(missed);
  expect(messages(891061)).toHaveLength(1);
});

it.skipIf(!hasTestDatabase)("turns off every alert from a signed link and keeps a record of each choice", async () => {
  const owner = await member("stop-link", 891062);
  const bystander = await member("stop-bystander", 891063);
  const first = await search(owner, "instant");
  const second = await search(owner, "daily");
  const other = await search(bystander, "instant");
  const offer = await createListing(db!, host, "published", "Before stopping");
  await notifyListingMatches(offer);
  const markup = deliveries.find(row => row.chat_id === 891062)!.reply_markup as { inline_keyboard: { text: string; url: string }[][] };
  const token = new URL(markup.inline_keyboard.flat().find(button => button.text === "Turn off alerts")!.url).searchParams.get("token")!;

  const [id, signature] = token.split(".");
  for (const bad of [undefined, "", id, `${Number(id) + 1}.${signature}`, `${id}.${signature.slice(1)}A`, `99999999999.${signature}`]) {
    expect(await stopSearchAlerts(bad)).toBe(false);
  }
  expect((await getRequest(first))?.matchNotificationMode).toBe("instant");

  expect(await stopSearchAlerts(token)).toBe(true);
  expect(await stopSearchAlerts(token)).toBe(true);
  for (const request of [first, second]) expect(await getRequest(request)).toMatchObject(searchAlertFields("off", null));
  expect((await getRequest(other))?.matchNotificationMode).toBe("instant");
  const history = await db!`SELECT request_id, mode, transport, wording, source FROM search_alert_consents WHERE member_id = ${owner} ORDER BY id`;
  expect(history.slice(0, 2).map(row => ({ ...row }))).toEqual([
    { request_id: first, mode: "instant", transport: "telegram", wording: SEARCH_ALERT_CONSENT, source: "settings" },
    { request_id: second, mode: "daily", transport: "telegram", wording: SEARCH_ALERT_CONSENT, source: "settings" },
  ]);
  expect(history.slice(2).map(row => [row.request_id, row.mode, row.source]).sort()).toEqual([[first, "off", "stop_link"], [second, "off", "stop_link"]].sort());

  const after = await createListing(db!, host, "published", "After stopping");
  await notifyListingMatches(after);
  await sendDailyMatchNotifications();
  expect(messages(891062)).toHaveLength(1);
  // The record outlives the search.
  await deleteOwnPost("search", first, owner);
  expect(await db!`SELECT 1 FROM search_alert_consents WHERE request_id = ${first}`).toHaveLength(2);
});
