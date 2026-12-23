import { afterAll, afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, createListing, createUser, hasTestDatabase, testSql } from "@/test/db-fixtures";
import { fakeTelegram } from "@/test/telegram-mock";
import { syncTelegramListing } from "../telegram-listing-sharing";
import { fromDayNumber, todayInBerlin } from "../dates";
import { saveRequest } from "../requests";

const sql = hasTestDatabase ? testSql() : null!;
const owner = "itest_optional_telegram";
const chat = "-100987654321";
const origin = "https://isolated-preview.example.test";

beforeEach(async () => {
  if (!hasTestDatabase) return;
  await createUser(sql, owner);
  vi.stubEnv("TELEGRAM", "on");
  vi.stubEnv("TELEGRAM_BOT_TOKEN", "123456:synthetic-only");
  vi.stubEnv("TELEGRAM_GROUP_ID", chat);
  vi.stubEnv("TELEGRAM_LISTING_TEST_CHAT_ID", chat);
  vi.stubEnv("TELEGRAM_LISTINGS_TOPIC_ID", "37");
  vi.stubEnv("TELEGRAM_LISTING_TEST_BOT_ID", "123456");
  vi.stubEnv("TELEGRAM_LISTING_TEST_ORIGIN", origin);
  vi.stubEnv("TELEGRAM_LISTING_SHARING_ENABLED", "1");
  vi.stubEnv("TELEGRAM_LISTING_TEST_DELIVERY", "1");
});
afterEach(async () => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  if (hasTestDatabase) {
    await sql`DELETE FROM telegram_posts WHERE chat_id = ${chat}`;
    await cleanup(sql);
  }
});
afterAll(async () => { if (hasTestDatabase) await sql.end(); });

it.skipIf(!hasTestDatabase)("shares opted-in active offers once, edits the same post and takes it down when permission is withdrawn", async () => {
  const mock = fakeTelegram();
  const id = await createListing(sql, owner, "published", "Light & quiet");
  await sql`UPDATE listings SET city = 'Berlin', description = 'Private details', address = 'Private street' WHERE id = ${id}`;
  expect(await syncTelegramListing("offer", id)).toBe("unchanged");
  await sql`UPDATE listings SET share_on_telegram = true, allow_public_sharing = true, status = 'paused' WHERE id = ${id}`;
  expect(await syncTelegramListing("offer", id)).toBe("unchanged");
  await sql`UPDATE listings SET status = 'published' WHERE id = ${id}`;
  expect(await Promise.all([syncTelegramListing("offer", id), syncTelegramListing("offer", id)])).toContain("sent");
  const [send] = mock.sends();
  expect(mock.sends()).toHaveLength(1);
  expect(send.params.text).toContain("Light &amp; quiet");
  expect(send.params.text).toContain("Berlin");
  expect(send.params.text).not.toMatch(/Private|itest_optional/);
  expect(send.params).toMatchObject({
    chat_id: chat, message_thread_id: 37,
    link_preview_options: { url: expect.stringContaining(`${origin}/share/offer/${id}?v=`), prefer_large_media: true },
    reply_markup: { inline_keyboard: [[{ text: "View home on SimbaCasa", url: `${origin}/listing/${id}` }]] },
  });
  await sql`UPDATE listings SET description = 'A private edit' WHERE id = ${id}`;
  expect(await syncTelegramListing("offer", id)).toBe("unchanged");
  await sql`UPDATE listings SET title = 'New title' WHERE id = ${id}`;
  expect(await syncTelegramListing("offer", id)).toBe("edited");
  expect(mock.sends()).toHaveLength(1);
  await sql`UPDATE listings SET allow_public_sharing = false WHERE id = ${id}`;
  expect(await syncTelegramListing("offer", id)).toBe("removed");
  expect(mock.messages.size).toBe(0);
});

it.skipIf(!hasTestDatabase)("restricts test delivery to the isolated group and removes a fulfilled search", async () => {
  const mock = fakeTelegram();
  const today = todayInBerlin();
  const id = await saveRequest({
    city: "Berlin", country: "DE", cityLat: 52.52, cityLng: 13.405, checkIn: fromDayNumber(today + 4), checkOut: fromDayNumber(today + 24),
    datesFlexible: false, guests: 1, areas: ["Private areas"], roomType: "either", note: "Private search description",
    withPets: false, withChildren: false, maxBudgetCents: 5000, budgetPeriod: "night", needsAnmeldung: false,
    flintaOnly: false, swapListingId: null, allowPublicSharing: true, shareOnTelegram: true,
  }, owner);
  vi.stubEnv("VERCEL_ENV", "preview");
  expect(await syncTelegramListing("search", id)).toBe("skipped");
  vi.stubEnv("VERCEL_ENV", undefined);
  vi.stubEnv("TELEGRAM_GROUP_ID", "-100111");
  expect(await syncTelegramListing("search", id)).toBe("skipped");
  expect(mock.calls).toHaveLength(0);
  vi.stubEnv("TELEGRAM_GROUP_ID", chat);
  expect(await syncTelegramListing("search", id)).toBe("sent");
  const [send] = mock.sends();
  expect(send.params.text).toContain("Looking for a home in Berlin");
  expect(send.params.text).not.toMatch(/Private|itest_optional/);
  expect(send.params).toMatchObject({
    link_preview_options: { url: expect.stringContaining(`${origin}/share/search/${id}?v=`) },
    reply_markup: { inline_keyboard: [[{ text: "View home seeker on SimbaCasa", url: `${origin}/requests/${id}` }]] },
  });
  await sql`UPDATE housing_requests SET status = 'found' WHERE id = ${id}`;
  expect(await syncTelegramListing("search", id)).toBe("removed");
  expect(mock.messages.size).toBe(0);
});
