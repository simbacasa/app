import { beforeEach, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ limit: vi.fn(), geocodePublicLocation: vi.fn(), suggestPlaces: vi.fn() }));

vi.mock("@/db", () => ({
  getDb: () => ({ select: () => ({ from: () => ({ where: () => ({ limit: mocks.limit }) }) }) }),
}));
vi.mock("../geo", async (importOriginal) => ({
  ...await importOriginal<typeof import("../geo")>(),
  geocodePublicLocation: mocks.geocodePublicLocation,
  suggestPlaces: mocks.suggestPlaces,
}));

import { offerPublicArea } from "../offer-public-area";

const listing = { city: "Berlin", country: "DE", cityId: null, neighbourhood: "Schöneberg" };

beforeEach(() => vi.resetAllMocks());

it("uses the city centre without mapping a legacy district label or street geocode", async () => {
  mocks.limit.mockResolvedValue([]);
  expect(await offerPublicArea(listing)).toEqual({ lat: 52.52, lng: 13.405, neighbourhood: false });
  expect(mocks.geocodePublicLocation).not.toHaveBeenCalled();
});

it("uses the independently resolved public district centre", async () => {
  mocks.limit.mockResolvedValue([{ lat: 52.52, lng: 13.405, providerId: "city" }]);
  mocks.geocodePublicLocation.mockResolvedValue({
    ok: true, result: { lat: 52.48, lng: 13.35, publicLocation: { cityLat: 52.52, cityLng: 13.405 } },
  });
  expect(await offerPublicArea({ ...listing, cityId: 1 })).toEqual({ lat: 52.48, lng: 13.35, neighbourhood: true });
  expect(mocks.geocodePublicLocation).toHaveBeenCalledWith({
    city: "Berlin", country: "DE", providerId: "city", neighbourhood: "Schöneberg",
  });
});

it("uses a city-only view when district lookup has no more precise public result", async () => {
  mocks.limit.mockResolvedValue([{ lat: 52.52, lng: 13.405, providerId: "city" }]);
  mocks.geocodePublicLocation.mockResolvedValue({
    ok: true, result: { lat: 52.52, lng: 13.405, publicLocation: { cityLat: 52.52, cityLng: 13.405 } },
  });
  expect(await offerPublicArea({ ...listing, cityId: 1 })).toEqual({ lat: 52.52, lng: 13.405, neighbourhood: false });
});
