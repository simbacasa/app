import { afterAll, beforeAll, beforeEach, expect, it, vi } from "vitest";
import { cleanup, createListing, createUser, hasTestDatabase, testSql } from "@/test/db-fixtures";
import { getRequest, changeSearchPeriod, saveRequest } from "@/lib/requests";
import { todayInBerlin, fromDayNumber } from "@/lib/dates";
import { notifyListingMatches, notifySearchMatches, sendDailyMatchNotifications } from "@/lib/match-notifications";
import type { MatchNotificationMode } from "@/lib/match-notification-preference";
import { TelegramError, TelegramUnreachableError } from "@/lib/telegram-api";
import { withPostOwnerLock } from "@/lib/post-limits";

const { deliveries, failures } = vi.hoisted(() => ({
  deliveries: [] as { chat_id: number; text: string; reply_markup?: unknown }[],
  failures: new Map<number, Error>(),
}));
vi.mock("@/lib/telegram-api", async (original) => ({
  ...await original<typeof import("@/lib/telegram-api")>(),
  isBotConfigured: () => true,
  botCall: async (method: string, params: { chat_id: number; text: string; reply_markup?: unknown }) => {
    if (method !== "sendMessage") throw new Error(`Unexpected Telegram method: ${method}`);
    deliveries.push(params);
    const failure = failures.get(params.chat_id);
    if (failure) throw failure;
    return { message_id: deliveries.length };
  },
}));

const db = hasTestDatabase ? testSql() : null;
const host = "itest_notify_host";
const today = todayInBerlin();

beforeAll(async () => { if (db) await createUser(db, host); });
beforeEach(() => { deliveries.length = 0; failures.clear(); });
afterAll(async () => { if (db) { await cleanup(db); await db.end(); } });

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
