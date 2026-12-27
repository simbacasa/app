import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { ListingInput, RequestInput } from "../validation";

const parse = vi.hoisted(() => vi.fn());
vi.mock("@anthropic-ai/sdk", () => ({ default: class { messages = { parse }; } }));
vi.mock("@anthropic-ai/sdk/helpers/zod", () => ({ zodOutputFormat: () => ({ type: "json_schema" }) }));

import { removeAddresses, removeAddressesFromListing, removeAddressesFromSearch } from "../address-check";
import { removeAddressExcerpts } from "../property-address";

const found = (addresses: string[]) => ({ stop_reason: "end_turn", parsed_output: { addresses } });

beforeEach(() => {
  vi.stubEnv("ANTHROPIC_API_KEY", "test-key");
  parse.mockReset();
});
afterEach(() => vi.unstubAllEnvs());

it("removes only the exact addresses Claude finds and leaves the rest as written", async () => {
  parse.mockResolvedValue(found(["Weserstraße 58"]));
  const result = await removeAddresses({
    title: "Sunny room in Neukölln",
    description: "Available during 3 months, 2 rooms with a terrace. The flat is at Weserstraße 58, ring at Müller.",
    summary: null,
  });
  expect(result).toEqual({
    texts: {
      title: "Sunny room in Neukölln",
      description: "Available during 3 months, 2 rooms with a terrace. The flat is at [address removed], ring at Müller.",
      summary: null,
    },
    addresses: ["Weserstraße 58"],
  });
  const request = parse.mock.calls[0][0];
  expect(request.model).toBe("claude-haiku-5-5");
  // Only text with a number goes to Claude.
  expect(request.messages[0].content).toContain("Weserstraße 58");
  expect(request.messages[0].content).not.toContain("Sunny room");
});

it("ignores excerpts that aren't in the text or can't be an address", async () => {
  parse.mockResolvedValue(found(["Torstraße 1", "during", "3 m", " Weserstraße 58 ", "Weserstraße 58"]));
  expect(await removeAddresses({ description: "Available during 3 months at Weserstraße 58" })).toEqual({
    texts: { description: "Available during 3 months at [address removed]" },
    addresses: ["Weserstraße 58"],
  });
});

it("matches an address across a line break, longest excerpt first", () => {
  expect(removeAddressExcerpts("Weserstraße 58\n12045 Berlin, ring twice", ["Weserstraße 58", "Weserstraße 58 12045 Berlin"]))
    .toBe("[address removed], ring twice");
});

it("doesn't send text without a number", async () => {
  const texts = { title: "Room in Kreuzberg", description: "Quiet and close to the canal" };
  expect(await removeAddresses(texts)).toEqual({ texts, addresses: [] });
  expect(parse).not.toHaveBeenCalled();
});

it("still removes a plainly written address when the check fails, without logging the text", async () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  parse.mockRejectedValue(Object.assign(new Error("Request timed out."), { name: "APIConnectionTimeoutError" }));
  const texts = { description: "The flat is at Weserstraße 58" };
  expect(await removeAddresses(texts)).toEqual({ texts: { description: "The flat is at [address removed]" }, addresses: ["Weserstraße 58"] });
  expect(log).toHaveBeenCalledWith("Address check failed", "APIConnectionTimeoutError");
  expect(JSON.stringify(log.mock.calls)).not.toContain("Weserstraße");
  log.mockRestore();
});

it("only uses the patterns after a refusal or without an API key", async () => {
  const texts = { title: "2 rooms during 3 months", description: "The flat is at Weserstraße 58" };
  const cleaned = { texts: { title: texts.title, description: "The flat is at [address removed]" }, addresses: ["Weserstraße 58"] };
  parse.mockResolvedValue({ stop_reason: "refusal", parsed_output: null });
  expect(await removeAddresses(texts)).toEqual(cleaned);

  vi.stubEnv("ANTHROPIC_API_KEY", "");
  parse.mockClear();
  expect(await removeAddresses(texts)).toEqual(cleaned);
  expect(parse).not.toHaveBeenCalled();
});

it("checks every public text field of an offer in one request, and a search's note", async () => {
  parse.mockResolvedValue(found(["Weserstraße 58"]));
  const listing = {
    title: "Room at Weserstraße 58", description: "Weserstraße 58, 2nd floor", summary: "2 rooms",
    swapDestination: null, mandatoryCosts: "Electricity 30 € a month",
    propertyDetails: { floor: "2nd floor", sharedLiving: "Weserstraße 58 with 2 flatmates" },
    priceNightCents: 5000,
  } as unknown as ListingInput;
  const offer = await removeAddressesFromListing(listing);
  expect(offer.addresses).toEqual(["Weserstraße 58"]);
  expect(offer.listing).toMatchObject({
    title: "Room at [address removed]", description: "[address removed], 2nd floor", summary: "2 rooms",
    swapDestination: null, mandatoryCosts: "Electricity 30 € a month",
    propertyDetails: { floor: "2nd floor", sharedLiving: "[address removed] with 2 flatmates" },
    priceNightCents: 5000,
  });
  expect(parse).toHaveBeenCalledTimes(1);

  const search = await removeAddressesFromSearch({ note: "Near Weserstraße 58 please", city: "Berlin" } as unknown as RequestInput);
  expect(search).toMatchObject({ search: { note: "Near [address removed] please", city: "Berlin" }, addresses: ["Weserstraße 58"] });
});
