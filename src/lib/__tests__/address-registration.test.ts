import { expect, it } from "vitest";
import { addressRegistrationLabel, addressRegistrationStatus } from "../address-registration";
import { emptyPropertyDetails, propertyDetailsSchema } from "../property-details";

it("keeps historical confirmed offers and distinguishes the four registration choices", () => {
  expect(addressRegistrationStatus(true)).toBe("possible");
  expect(addressRegistrationStatus(true, { ...emptyPropertyDetails, registrationPossible: null })).toBe("possible");
  expect(addressRegistrationStatus(false)).toBe("unspecified");
  expect(addressRegistrationStatus(false, { ...emptyPropertyDetails, registrationPossible: false })).toBe("unavailable");
  const optional = propertyDetailsSchema.parse({
    ...emptyPropertyDetails, registrationPossible: null, registrationByArrangement: true,
  });
  expect(addressRegistrationStatus(false, optional)).toBe("arrangement");
  expect(addressRegistrationLabel("arrangement", "en")).toBe("Address registration · By arrangement");
  expect(addressRegistrationLabel("arrangement", "de")).toBe("Anmeldung · Nach Absprache");
});
