import { expect, it } from "vitest";
import { joinSwapPlaces, splitSwapPlaces } from "@/lib/swap-places";

it("reads and writes several places as one sentence", () => {
  expect(joinSwapPlaces(["Lisbon, Portugal", "Bali, Indonesia", "anywhere warm"])).toBe("Lisbon, Portugal or Bali, Indonesia or anywhere warm");
  expect(splitSwapPlaces("Lisbon, Portugal or anywhere warm")).toEqual(["Lisbon, Portugal", "anywhere warm"]);
  expect(splitSwapPlaces("")).toEqual([]);
});

it.each(["Lisbon", "Lisbon, Porto/Faro", "Porto or by the sea", "Orlando, Oregon"])("keeps the older text %s as it was", text => {
  expect(joinSwapPlaces(splitSwapPlaces(text))).toBe(text);
});
