import { runSearch } from "@/lib/search";
import { getListing } from "@/lib/listings";
import { bestHomeFit, personDetailFit } from "@/lib/detail-fit";
import { criteriaForListing } from "@/lib/people-search";
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from "vitest";
import { cleanup, createListing as createFixtureListing, createUser, hasTestDatabase, testSql } from "@/test/db-fixtures";
import { getRequest, changeSearchPeriod, requestToSearch, saveRequest } from "@/lib/requests";
import { todayInBerlin, fromDayNumber } from "@/lib/dates";
import { notifyListingMatches, notifySearchMatches, sendDailyMatchNotifications } from "@/lib/match-notifications";
import type { MatchNotificationMode } from "@/lib/match-notification-preference";
import { TelegramError, TelegramUnreachableError } from "@/lib/telegram-api";
import { withPostOwnerLock } from "@/lib/post-limits";

const { exchangeRateSnapshot } = vi.hoisted(() => ({ exchangeRateSnapshot: vi.fn() }));
vi.mock("@/lib/frankfurter-rates", () => ({ exchangeRateSnapshot }));

const deliveries: { chat_id: number; text: string; reply_markup?: unknown }[] = [];
const failures = new Map<number, Error>();
const allowedChats = new Set<number>();
const unexpected: string[] = [];
const testToken = "777777777:fixture-only";

async function captureTelegram(input: string | URL | Request, init?: RequestInit) {
  const url = input.toString();
  const body = JSON.parse(String(init?.body)) as (typeof deliveries)[number];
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

async function search(owner: string, mode: MatchNotificationMode, overrides: { withPets?: boolean; start?: number; end?: number } = {}) {
  return saveRequest({
    checkIn: fromDayNumber(today + (overrides.start ?? 12)), checkOut: fromDayNumber(today + (overrides.end ?? 32)),
    city: "Berlin", country: "DE", cityLat: 52.52, cityLng: 13.405,
    datesFlexible: false, guests: 1, areas: [], roomType: "either", note: null,
    withPets: overrides.withPets ?? false, withChildren: false, maxBudgetCents: 5000, budgetPeriod: "night",
    needsAnmeldung: false, flintaOnly: false, swapListingId: null, matchNotificationMode: mode,
  }, owner);
}

async function member(suffix: string, telegramId: number, status: "ok" | "blocked" | "unknown" = "ok") {
  allowedChats.add(telegramId);
  const id = "itest_notify_" + suffix;
  await createUser(db!, id, { telegramId });
  await db!`UPDATE users SET bot_dm_status = ${status} WHERE id = ${id}`;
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
  expect(messages(891001)[0]).toContain("Fits your search");
  expect(messages(891002)).toEqual([]);
  await db!`UPDATE housing_requests SET match_notification_mode = 'daily' WHERE id IN (${first}, ${second})`;
  await sendDailyMatchNotifications();
  expect(messages(891001)).toHaveLength(1);
  await db!`UPDATE listings SET title = 'Only cosmetics changed' WHERE id = ${offer}`;
  await notifyListingMatches(offer);
  expect(messages(891001)).toHaveLength(1);
});

it.skipIf(!hasTestDatabase)("combines the daily search and instant near-match searches without duplicate listings", async () => {
  const owner = await member("digest", 891003);
  const daily = await search(owner, "daily");
  await search(owner, "instant", { start: 14, end: 34 });
  const offer = await createListing(db!, host, "published", "One near offer");
  await db!`UPDATE availability_blocks SET end_day = ${today + 30} WHERE listing_id = ${offer}`;
  await notifyListingMatches(offer);
  expect(messages(891003)).toEqual([]);
  await sendDailyMatchNotifications();
  await sendDailyMatchNotifications();
  const [digest] = messages(891003);
  expect(messages(891003)).toHaveLength(1);
  expect(digest).toContain("Almost a match");
  expect(digest).toMatch(/18 of your 20 nights/);
  expect(digest.split("One near offer")).toHaveLength(2);
  expect(actionUrl(891003)).toContain(`/explore?mine=${daily}`);
  expect(digest.split("Berlin,")).toHaveLength(3);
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
  expect(messages(891009)[0]).toContain(`Berlin, `);
  expect((await getRequest(id))?.status).toBe("open");
  await withPostOwnerLock(owner, tx => changeSearchPeriod(id, owner, "cover_all", null, tx));
  const later = await createListing(db!, host, "published");
  await notifyListingMatches(later);
  expect(messages(891009)).toHaveLength(1);
  await withPostOwnerLock(owner, tx => changeSearchPeriod(id, owner, "restore", { startDay: today + 22, endDay: today + 32 }, tx));
  await notifySearchMatches(id);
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
  expect(messages(891021)[0]).toContain("£600 for the stay");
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
  expect(messages(891025)[0]).toContain("€650 for the stay");
});
