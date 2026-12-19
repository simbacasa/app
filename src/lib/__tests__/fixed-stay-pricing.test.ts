import { expect, it } from "vitest";
import { formatFixedStayPrice, acceptsFixedStay, quotedRates } from "../pricing";
import { listingSchema } from "../validation";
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
