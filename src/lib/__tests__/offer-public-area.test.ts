import { beforeEach, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ limit: vi.fn(), suggestPlaces: vi.fn() }));

vi.mock("@/db", () => ({
  getDb: () => ({ select: () => ({ from: () => ({ where: () => ({ limit: mocks.limit }) }) }) }),
}));
vi.mock("../geo", async (importOriginal) => ({
  ...await importOriginal<typeof import("../geo")>(),
  suggestPlaces: mocks.suggestPlaces,
}));

import { offerPublicArea } from "../offer-public-area";

const listing = { city: "Berlin", country: "DE", cityId: null, neighbourhood: "Schöneberg", lat: 52.4901, lng: 13.3512 };

beforeEach(() => vi.resetAllMocks());

it("uses the city centre without mapping a legacy district label or street geocode", async () => {
  mocks.limit.mockResolvedValue([]);
  expect(await offerPublicArea(listing)).toEqual({ lat: 52.52, lng: 13.405, neighbourhood: false });
});

it.each([
  ["Berlin", "DE", "Schöneberg", { lat: 52.4822, lng: 13.3552 }],
  ["Paris", "FR", "12th", { lat: 48.8415, lng: 2.3884 }],
  ["New York", "US", "Bed-Stuy", { lat: 40.6834, lng: -73.9412 }],
])("shows the neighbourhood of a home in %s without asking the city search", async (city, country, neighbourhood, middle) => {
  mocks.limit.mockResolvedValue([{ lat: 0, lng: 0 }]);
  expect(await offerPublicArea({ ...listing, city, country, cityId: 1, neighbourhood })).toEqual({ ...middle, neighbourhood: true });
  expect(mocks.suggestPlaces).not.toHaveBeenCalled();
});

it.each([null, "Weserstraße 10"])("shows only the city for a home whose neighbourhood is %s", async (neighbourhood) => {
  mocks.limit.mockResolvedValue([{ lat: 52.52, lng: 13.405 }]);
  expect(await offerPublicArea({ ...listing, cityId: 1, neighbourhood })).toEqual({ lat: 52.52, lng: 13.405, neighbourhood: false });
});

it("shows the circle around a home's street when the host gave one", async () => {
  expect(await offerPublicArea({ ...listing, cityId: 1, aroundStreet: true }))
    .toEqual({ lat: 52.4901, lng: 13.3512, neighbourhood: true, radiusM: 500 });
});
