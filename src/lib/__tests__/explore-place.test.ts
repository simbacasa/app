import { afterEach, expect, it, vi } from "vitest";
import { explorePlaceCookie, rememberedExploreHref, rememberExplorePlace } from "../explore-place";

afterEach(() => vi.unstubAllGlobals());

const lisbon = "boardCity=Lisbon&boardCountry=PT&boardLat=38.7&boardLng=-9.1";

it("opens Explore at the last chosen place on both tabs", () => {
  expect(rememberedExploreHref("homes", {}, lisbon)).toBe(`/explore?${lisbon}`);
  expect(rememberedExploreHref("people", { tab: "people", lang: "de" }, lisbon)).toBe(`/explore?tab=people&${lisbon}&lang=de`);
});

it("lets every link that asks for something win", () => {
  for (const raw of [{ boardCity: "Berlin" }, { country: "DE" }, { mine: "4" }, { posted: "4" }, { checkIn: "2027-01-01" }, { sort: "newest" }])
    expect(rememberedExploreHref("homes", raw, lisbon)).toBeNull();
});

it("ignores missing or strange values and keeps only the place", () => {
  expect(rememberedExploreHref("homes", {}, undefined)).toBeNull();
  expect(rememberedExploreHref("homes", {}, "maxPrice=3")).toBeNull();
  expect(rememberedExploreHref("homes", {}, "boardCity=Berlin&maxPrice=3&posted=4")).toBe("/explore?boardCity=Berlin");
});

it("keeps a chosen place and forgets it for Anywhere", () => {
  const page = { cookie: "" };
  vi.stubGlobal("document", page);
  vi.stubGlobal("location", { protocol: "https:" });
  rememberExplorePlace(new URLSearchParams(`${lisbon}&maxPrice=900`));
  expect(decodeURIComponent(page.cookie.split(";")[0])).toBe(`${explorePlaceCookie}=${lisbon}`);
  expect(page.cookie).toContain("Max-Age=31536000");
  rememberExplorePlace(new URLSearchParams("maxPrice=900"));
  expect(page.cookie).toContain("Max-Age=0");
});
