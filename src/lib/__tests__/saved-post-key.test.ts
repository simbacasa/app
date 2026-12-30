import { expect, it } from "vitest";
import { readSavedPostKey, savedPostKey } from "../saved-post-key";

it("reads back only names it could have made", () => {
  expect(readSavedPostKey(savedPostKey("offer", 12))).toEqual({ kind: "offer", id: 12 });
  expect(readSavedPostKey(savedPostKey("removed", 7))).toEqual({ kind: "removed", id: 7 });
  for (const wrong of ["home-1", "offer-", "offer-1x", "offer--1", "search-9999999999", 5, null]) expect(readSavedPostKey(wrong)).toBeNull();
});
