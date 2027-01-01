import { describe, expect, it } from "vitest";
import { criteriaForListing } from "../people-search";
import { matchLevel, matchStatus } from "../match-level";
import { bestHomeFit, bestPersonFit, homeFit, wantsFromRequest, wantsFromSearchUrl } from "../detail-fit";
import { toDayNumber } from "../dates";

const d = (s: string) => toDayNumber(s);
const home = {
  blocks: [{ startDay: d("2027-01-01"), endDay: d("2027-02-28") }], minNights: null, maxNights: null,
  maxGuests: 2, currency: "EUR", priceNightCents: 4000, priceWeekCents: null, priceMonthCents: null,
};

describe("detail fit", () => {
  it("reads dates, people and budget from a search link", () => {
    const w = wantsFromSearchUrl("/search?checkIn=2027-01-10&checkOut=2027-01-20&guests=2&maxPrice=30&budgetUnit=night");
    expect(w).toMatchObject({ checkIn: d("2027-01-10"), checkOut: d("2027-01-20"), guests: 2, budgetCents: 3000, budgetPeriod: "night" });
    expect(wantsFromSearchUrl("/search?sort=newest")).toBeNull();
    expect(wantsFromSearchUrl("https://evil.example/search?checkIn=2027-01-10")).toBeNull();
  });

  it("is 100% for an exact fit and explains a near one", () => {
    const base = { checkIn: d("2027-01-10"), checkOut: d("2027-01-20"), guests: 1, budgetCents: null, budgetPeriod: "night" as const };
    expect(homeFit(home, base)).toMatchObject({ percent: 100, reasons: [] });
    expect(homeFit({ ...home, petsAllowed: false }, { ...base, requirements: { withPets: true } })).toBeNull();
    const over = homeFit(home, { ...base, budgetCents: 3000 });
    expect(over!.percent).toBeLessThan(100);
    expect(over!.reasons[0]).toMatch(/over your budget/);
    expect(homeFit(home, { ...base, checkIn: d("2027-06-01"), checkOut: d("2027-06-10") })).toBeNull();
  });

  it("honours explicit property and amenity filters on listing details", () => {
    const wants = wantsFromSearchUrl("/search?checkIn=2027-01-10&checkOut=2027-01-20&roomType=shared&amenities=wifi")!;
    expect(homeFit({ ...home, roomType: "whole_flat" }, wants)).toBeNull();
    expect(homeFit({ ...home, roomType: "shared" }, wants)).toBeNull();
  });

  it("compares a fixed quote to the cent, even when nightly rounding would differ", () => {
    const startDay = d("2027-01-10");
    const endDay = d("2027-01-13");
    const offer = { ...home, priceNightCents: null, fixedStayPrice: { startDay, endDay, cents: 10001 } };
    const wants = { checkIn: startDay, checkOut: endDay, guests: 1, budgetCents: 10001, budgetPeriod: "total" as const };
    expect(homeFit(offer, wants)).toMatchObject({ percent: 100, reasons: [] });
    expect(homeFit(offer, { ...wants, budgetCents: 10000 })?.reasons).toEqual(["€0.01 over your total budget"]);
  });

  it("uses searches in the same city and marks an unavailable exchange rate as unknown", () => {
    const r = { city: "Berlin", checkIn: 1, checkOut: 5, guests: 1, maxBudgetCents: 5000, budgetPeriod: "night" as const, currency: "EUR" };
    expect(wantsFromRequest(r, { city: "Lisbon", currency: "EUR" })).toBeNull();
    expect(wantsFromRequest(r, { city: "berlin", currency: "EUR" })!.budgetCents).toBe(5000);
    expect(wantsFromRequest(r, { city: "Berlin", currency: "GBP" })).toMatchObject({
      budgetCents: null, budgetCurrencyUnknown: true,
    });
  });
});

describe("best of your posts", () => {
  it("compares a home with your best-fitting search in its city and names it", () => {
    const berlin = { ...home, city: "Berlin" };
    const r = (checkIn: string, checkOut: string, city = "Berlin") => ({
      city, checkIn: d(checkIn), checkOut: d(checkOut), guests: 1, maxBudgetCents: null, budgetPeriod: null, currency: "EUR",
    });
    // One only partly inside the free dates, one fully inside, one elsewhere.
    const best = bestHomeFit(berlin, [r("2027-02-20", "2027-03-10"), r("2027-01-05", "2027-01-15"), r("2027-01-05", "2027-01-15", "Lisbon")]);
    expect(best!.fit.percent).toBe(100);
    expect(best!.label).toBe("Compared with your Berlin search, 5 Jan to 15 Jan 2027");
    expect(bestHomeFit(berlin, [r("2027-01-05", "2027-01-15", "Lisbon")])).toBeNull();
  });
});

it("checks each separate requested period as an opportunity for an individual home offer", () => {
  const available = { ...home, city: "Berlin" };
  const search = {
    city: "Berlin", checkIn: d("2027-01-05"), checkOut: d("2027-01-15"), guests: 1,
    maxBudgetCents: 4000, budgetPeriod: "night" as const, currency: "EUR", requestedPeriods: [
      { startDay: d("2027-01-05"), endDay: d("2027-01-15") },
      { startDay: d("2027-06-05"), endDay: d("2027-06-15") },
    ],
  };
  expect(bestHomeFit(available, [search])).toMatchObject({
    fit: { percent: 100 }, label: "Compared with your Berlin search, 5 Jan to 15 Jan 2027",
  });
});

it("quotes matching dates with one-time charges and only marks a comparable budget as exceeded", () => {
  const offer = { ...home, priceNightCents: 4000, recurringMandatoryCost: { cents: 500, period: "night" as const },
    oneTimeMandatoryCostCents: 2500, mandatoryCosts: "None" };
  const search = { checkIn: d("2027-01-10"), checkOut: d("2027-01-18"), guests: 1, budgetCents: 35000,
    budgetPeriod: "total" as const, budgetCurrency: "EUR" };
  expect(homeFit(offer, search)).toMatchObject({ percent: 90, stay: {
    checkIn: search.checkIn, checkOut: search.checkOut, totalCents: 38500, aboveBudget: true,
  } });
  expect(homeFit(offer, { ...search, budgetCurrency: "USD" })?.stay?.aboveBudget).toBe(false);
  const shorter = { ...offer, blocks: [{ startDay: d("2027-01-12"), endDay: search.checkOut }] };
  expect(homeFit(shorter, search)?.stay).toMatchObject({ checkIn: d("2027-01-12"), totalCents: 29500, aboveBudget: false });
});

it("tells a host what their own post leaves out, and a seeker what to ask", () => {
  const startDay = d("2030-01-01");
  const search = { city: "Berlin", cityLat: 52.52, cityLng: 13.405, checkIn: startDay, checkOut: startDay + 10, guests: 1,
    roomType: "either" as const, maxBudgetCents: 1_000_000, budgetPeriod: "month" as const, currency: "EUR", areas: [] };
  const loft = { ...home, title: "Loft", city: "Berlin", lat: 52.52, lng: 13.405, roomType: "whole_flat" as const,
    blocks: [{ startDay, endDay: startDay + 30 }], maxGuests: null };
  const asHost = bestPersonFit(search, [loft], criteriaForListing)!;
  expect(asHost.fit).toMatchObject({ percent: 99, unknown: true, homeIncomplete: true, reasons: ["Your post doesn’t say how many people can stay."] });
  expect(bestPersonFit(search, [{ ...loft, maxGuests: 2 }], criteriaForListing)!.fit).toEqual({ percent: 100, reasons: [], unknown: undefined });
  expect(bestHomeFit(loft, [search])!.fit).toMatchObject({ percent: 99, unknown: true, reasons: ["Ask the host how many people can stay."] });
});

it("names what a match is compared with, and only calls it open when nothing is known to be off", () => {
  expect(matchStatus(matchLevel(100), "home")).toBe("Fits your home");
  expect(matchStatus(matchLevel(99, true), "home")).toBe("Could fit your home");
  expect(matchStatus(matchLevel(50, true), "search")).toBe("Almost fits your search");
  expect(matchStatus(matchLevel(99), "filters")).toBe("Almost fits your filters");
});

it("compares a home that is only there as a swap with searches that offer one, and leaves the budget out", () => {
  const startDay = d("2030-01-01");
  const search = { city: "Berlin", cityLat: 52.52, cityLng: 13.405, checkIn: startDay, checkOut: startDay + 10, guests: 1,
    roomType: "either" as const, maxBudgetCents: 100, budgetPeriod: "month" as const, currency: "EUR", areas: [], swapListingId: null as number | null };
  const swap = { ...home, title: "Swap", city: "Berlin", lat: 52.52, lng: 13.405, roomType: "whole_flat" as const, swapOnly: true,
    priceNightCents: null, priceWeekCents: null, priceMonthCents: null, blocks: [], openEndedStartDay: startDay - 5, maxGuests: 2 };
  expect(bestHomeFit(swap, [search])).toBeNull();
  expect(bestPersonFit(search, [swap], criteriaForListing)).toBeNull();
  const offering = { ...search, swapListingId: 7 };
  expect(bestHomeFit(swap, [offering])!.fit).toMatchObject({ percent: 100, reasons: [] });
  expect(bestPersonFit(offering, [swap], criteriaForListing)!.fit).toMatchObject({ percent: 100, reasons: [] });
  expect(bestHomeFit(swap, [{ ...offering, checkOut: null, datesFlexible: false }] as never)!.fit.reasons)
    .toEqual(["The dates could work. Agree the length of the stay with the host."]);
});
