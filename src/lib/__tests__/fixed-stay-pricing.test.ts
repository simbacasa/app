import { expect, it } from "vitest";
import { formatFixedStayPrice, acceptsFixedStay, quotedRates } from "../pricing";
import { OFFER_TITLE_TOO_LONG, offerTitleLength, shortenGeneratedOfferTitle } from "../offer-title";
import { listingSchema, listingSchemaForEdit } from "../validation";
import { toDayNumber } from "../dates";

const amount = 75_000;
const start = "2027-01-05";
const end = "2027-01-10";
const fixed = { cents: amount, startDay: toDayNumber(start), endDay: toDayNumber(end) };

const listing = {
  title: "Synthetic flat",
  publicLocation: { city: "Berlin", country: "DE", neighbourhood: null },
  fixedStayCents: amount,
  priceNightCents: null, priceWeekCents: null, priceMonthCents: null,
  roomType: "whole_flat", flatmateCount: null, maxGuests: 2,
  depositCents: 0, flintaOnly: false, minNights: null, maxNights: null,
  blocks: [{ start, end }], flexibleDays: [], photoKeys: [], fairRentPledge: true,
};

it("accepts a fixed total for one continuous period and rejects ambiguous pricing", () => {
  expect(listingSchema.safeParse(listing).success).toBe(true);
  expect(listingSchema.safeParse({ ...listing, priceNightCents: 100 }).success).toBe(false);
  expect(listingSchema.safeParse({
    ...listing, blocks: [{ start, end }, { start: "2027-02-05", end: "2027-02-10" }],
  }).success).toBe(false);
});

it("quotes the advertised total without inventing nightly or weekly rates", () => {
  expect(formatFixedStayPrice(fixed, "EUR")).toContain("€750 total");
  expect(quotedRates({ fixedStayPrice: fixed, priceNightCents: null, priceWeekCents: null, priceMonthCents: null })).toEqual([]);
  expect(acceptsFixedStay(fixed, { checkIn: fixed.startDay, checkOut: fixed.endDay })).toBe(true);
  expect(acceptsFixedStay(fixed, { checkIn: fixed.startDay + 1, checkOut: fixed.endDay })).toBe(false);
});

it("limits new and changed offer titles while preserving existing long titles", () => {
  const exact = "Wohnung".padEnd(70, "ü");
  const legacy = exact + "r";
  expect(listingSchema.safeParse({ ...listing, title: exact }).success).toBe(true);
  expect(listingSchema.safeParse({ ...listing, title: legacy }).error?.issues[0]?.message).toBe(OFFER_TITLE_TOO_LONG);
  expect(listingSchemaForEdit(legacy).parse({ ...listing, title: legacy }).title).toBe(legacy);
  expect(listingSchemaForEdit(legacy).safeParse({ ...listing, title: legacy + "!" }).success).toBe(false);
  expect(listingSchema.safeParse({ ...listing, title: "🏡".repeat(70) }).success).toBe(true);
});

it("shortens an overlong generated title without splitting a Unicode code point", () => {
  expect(shortenGeneratedOfferTitle("Bright flat")).toBe("Bright flat");
  expect(offerTitleLength(shortenGeneratedOfferTitle("🏡".repeat(75)))).toBe(70);
  const title = shortenGeneratedOfferTitle("A particularly sunny and quiet Berlin apartment by the canal with a balcony");
  expect(offerTitleLength(title)).toBeLessThanOrEqual(70);
  expect(title).toMatch(/canal with a$/);
});
