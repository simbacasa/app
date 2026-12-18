import { expect, it } from "vitest";
import { comparableCopy, limitedTextCorrection } from "../listing-edit-entitlement";

it("measures a correction on what the member changed, not on the address that saving removed", () => {
  // An older post has the address in its title. The member fixes a typo, and saving removes the address.
  const before = "Sunny rom at Weserstraße 58, Neukölln";
  const after = "Sunny room at [address removed], Neukölln";
  expect(limitedTextCorrection(comparableCopy(before, ["Weserstraße 58"]), after)).toBe(true);
  expect(limitedTextCorrection(comparableCopy(before), after)).toBe(false);
});

it("prepares old text with the same address rules as new text", () => {
  expect(comparableCopy("Adresse: Weserstraße 58\nSunny room")).toBe("[address removed]\nSunny room");
  expect(comparableCopy(null, ["Weserstraße 58"])).toBeNull();
});
