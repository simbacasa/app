import { describe, expect, it, vi } from "vitest";
import { toDayNumber } from "../dates";
import { draftFromPost, prepareDraftDescription, redactListingContactDetails, resolveFlexibleDraftWindow, searchDraftFromPost } from "../listing-draft";

const provider = vi.hoisted(() => ({ parse: vi.fn() }));
vi.mock("@anthropic-ai/sdk", () => ({
  default: class {
    beta = { messages: { parse: provider.parse } };
  },
}));

describe("redactListingContactDetails", () => {
  it("removes common contact details while preserving dates and prices", () => {
    const post = "4–25 Jan 2027, €750. Email anna@example.org or see https://example.org/anna. Telegram @anna_b or +49 170 1234567.";
    const cleaned = redactListingContactDetails(post);
    expect(cleaned).toContain("4–25 Jan 2027, €750.");
    expect(cleaned).not.toMatch(/anna@example|example\.org|@anna_b|1234567/);
  });
});

describe("prepareDraftDescription", () => {
  it("preserves source details in the description and flags them once for review", () => {
    const source = "Ich zeichne abends. Mein Budget liegt bei 650 Euro insgesamt.";
    const budget = "Mein Budget liegt bei 650 Euro insgesamt.";
    expect(prepareDraftDescription("Ich zeichne abends.", [budget, budget], source)).toEqual({
      description: source.replace(". Mein", ".\n\nMein"),
      excerpts: [budget],
    });
    expect(prepareDraftDescription(source, [budget], source).description).toBe(source);
  });

  it("rejects invented excerpts and excerpts containing redaction placeholders", () => {
    const source = "Keys on Sunday. Contact [handle removed].";
    expect(prepareDraftDescription("Keys on Sunday.", ["Keys on Monday.", "Contact [handle removed]."], source)).toEqual({
      description: "Keys on Sunday.",
      excerpts: [],
    });
  });
});

describe("flexible publishing extraction", () => {
  it("uses named months as reviewable window boundaries without inventing arrival or departure dates", () => {
    expect(resolveFlexibleDraftWindow({ start: "--03", end: "--06" },
      "Lisbon for one or two months between March and June", toDayNumber("2026-12-21")))
      .toEqual({ start: "2027-03-01", end: "2027-06-30" });
  });

  it("retains explicit bounds and discards an invented year", () => {
    expect(resolveFlexibleDraftWindow({ start: "2027-11-01", end: "2028-02-29" },
      "From November 2027 to February 2028")).toEqual({ start: "2027-11-01", end: "2028-02-29" });
    expect(resolveFlexibleDraftWindow({ start: "2027-11-01", end: "2028-02-29" },
      "Somewhere this winter")).toEqual({ start: null, end: null });
  });
});

it("returns a reviewable flexible draft from the assisted publishing response", async () => {
  const post = "I'm looking for somewhere in Lisbon for one or two months between March and June.";
  provider.parse.mockResolvedValueOnce({ model: "test", stop_reason: "end_turn", usage: {},
    parsed_output: {
      city: "Lisbon", areas: [], description: post, reviewExcerpts: [], periods: [],
      flexibleAvailability: { start: "--03", end: "--06", unit: "month", desired: 2, minimum: 1, maximum: 2 },
      datesFlexible: true, roomType: null, guests: null, budget: null, budgetPeriod: null,
      needsAnmeldung: null, withPets: null, flintaOnly: null,
    },
  });
  const result = await searchDraftFromPost(post);
  expect(result).toMatchObject({ city: "Lisbon", periods: [],
    flexibleAvailability: { unit: "month", desired: 2, minimum: 1, maximum: 2 },
  });
  expect(result?.flexibleAvailability?.start).toMatch(/-03-01$/);
  expect(result?.flexibleAvailability?.end).toMatch(/-06-30$/);
  expect(provider.parse).toHaveBeenCalledWith(expect.objectContaining({ system: expect.stringContaining("flexibleAvailability") }));
});

it("extracts a reviewable open-ended search without inventing a departure", async () => {
  const post = "Looking in Lisbon from 1 March 2030, no fixed move-out date, minimum 30 nights.";
  provider.parse.mockResolvedValueOnce({
    model: "test", stop_reason: "end_turn", usage: {},
    parsed_output: {
      city: "Lisbon", areas: [], description: post, reviewExcerpts: [], periods: [],
      openEnded: { start: "2030-03-01", minimumNights: 30 }, datesFlexible: true,
      roomType: null, guests: null, budget: null, budgetPeriod: null,
      needsAnmeldung: null, withPets: null, flintaOnly: null,
    },
  });
  const result = await searchDraftFromPost(post);
  expect(result).toMatchObject({
    periods: [], openEnded: { start: "2030-03-01", minimumNights: 30 },
  });
  expect(result?.flexibleAvailability).toBeFalsy();
});

it("extracts an indefinite offer and drops any conflicting finite period from the assistant", async () => {
  const post = "My Lisbon flat is available indefinitely from 1 March 2030, €950 per month, minimum 14 nights.";
  provider.parse.mockResolvedValueOnce({
    model: "test", stop_reason: "end_turn", usage: {},
    parsed_output: {
      title: "Lisbon flat", city: "Lisbon", description: post, reviewExcerpts: [],
      fixedStayEuros: null, priceNightEuros: null, priceWeekEuros: null, priceMonthEuros: 950,
      propertyDetails: { amenities: [] }, utilityStatus: null, mandatoryCosts: null,
      depositEuros: null, roomType: "whole_flat", maxGuests: null, flintaOnly: null,
      anmeldung: null, petsAllowed: null, minNights: 14, maxNights: null,
      openEnded: { start: "2030-03-01" }, periods: [{ start: "2030-03-01", end: "2030-04-01" }],
    },
  });
  const result = await draftFromPost(post);
  expect(result).toMatchObject({
    periods: [], openEnded: { start: "2030-03-01" }, priceMonthEuros: 950, minNights: 14,
  });
});
