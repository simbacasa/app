import { describe, it, expect } from "vitest";
import { areaOf, approximate, basicsOnly } from "../visibility";
import { listingSchema } from "../validation";
import { idCheckKey, isOwnIdCheckKey } from "../photos";
import { escapeHtml } from "../bot";

describe("what people without an approved account see", () => {
  it("shows the district, not the street", () => {
    expect(areaOf("Weserstraße 10, Neukölln", "Berlin")).toBe("Neukölln, Berlin");
    expect(areaOf("Weserstraße 10, Neukölln, Berlin", "Berlin")).toBe("Neukölln, Berlin");
    expect(areaOf("Tempelhofer Feld, Columbiadamm, Tempelhof", "Berlin")).toBe("Tempelhof, Berlin");
    expect(areaOf("Carrer de Verdi 10, Gràcia, Barcelona", "Barcelona")).toBe("Gràcia, Barcelona");
  });

  it("never shows a bare street or a postcode as the area", () => {
    expect(areaOf("Weserstraße 10", "Berlin")).toBe("Berlin");
    expect(areaOf("Weserstraße 10, Neukölln, 12047", "Berlin")).toBe("Neukölln, Berlin");
    expect(areaOf("Hinterhaus, Weserstr 17, Berlin", "Berlin")).toBe("Berlin");
    expect(areaOf("Rua Augusta 1, Lisbon", "Lisbon")).toBe("Lisbon");
  });

  it("moves pins to a ~500 m grid", () => {
    expect(approximate(52.4871)).toBeCloseTo(52.485, 6);
    expect(Math.abs(approximate(13.4312) - 13.4312)).toBeLessThanOrEqual(0.0025);
  });

  it("drops the description from search results", () => {
    const out = basicsOnly({ lat: 52.4871, lng: 13.4312, description: "Ring twice, 3rd floor", id: 1 });
    expect(out.description).toBeNull();
    expect(out.id).toBe(1);
  });

  it("keeps the host's short description, which they wrote for everyone", () => {
    const out = basicsOnly({ lat: 52.4871, lng: 13.4312, description: "Ring twice", summary: "Bright room, calm flatmates" });
    expect(out.summary).toBe("Bright room, calm flatmates");
    expect(out.description).toBeNull();
  });
});

describe("posting a place", () => {
  const base = {
    title: "Room in Neukölln", publicLocation: { city: "Berlin", country: "DE", neighbourhood: "Neukölln" },
    priceNightCents: null, priceWeekCents: null, priceMonthCents: 60000,
    roomType: "shared", flatmateCount: 1, maxGuests: 1, flintaOnly: false, depositCents: 0,
    minNights: null, maxNights: null, blocks: [{ start: "2027-01-01", end: "2027-02-01" }],
    flexibleDays: [], photoKeys: [],
  };

  it("accepts a realistic Bali rent and rejects values outside the stored integer range", () => {
    const offer = { ...base, publicLocation: { city: "Ubud", country: "ID", neighbourhood: null },
      currency: "IDR", priceMonthCents: 1_200_000_000, depositCents: 600_000_000 };
    expect(listingSchema.parse(offer).priceMonthCents).toBe(1_200_000_000);
    expect(listingSchema.safeParse({ ...offer, depositCents: 2_147_483_648 }).success).toBe(false);
  });

  it("requires the number of people a home suits", () => {
    const missing = Object.fromEntries(Object.entries(base).filter(([key]) => key !== "maxGuests"));
    for (const home of [missing, { ...base, maxGuests: null }, { ...base, maxGuests: 0 }]) {
      expect(listingSchema.safeParse(home).error?.issues[0]?.message).toBe("Choose how many people your home suits.");
    }
  });

  it("caps the public short description at 160 characters", () => {
    const ok = { ...base, fairRentPledge: true, summary: "x".repeat(160) };
    expect(listingSchema.safeParse(ok).success).toBe(true);
    expect(listingSchema.safeParse({ ...ok, summary: "x".repeat(161) }).success).toBe(false);
  });

  it("records no additional costs for unchecked declarations and keeps the utility status and deposit", () => {
    const offer = listingSchema.parse({
      ...base, hasAdditionalMandatoryCosts: false, utilityStatus: "not_included", depositCents: 50000,
    });
    expect(offer.mandatoryCosts).toBe("None");
    expect(offer.utilityStatus).toBe("not_included");
    expect(offer.depositCents).toBe(50000);
  });

  it("requires details for declared costs and accepts existing stored cost text", () => {
    const offer = { ...base, hasAdditionalMandatoryCosts: true, utilityStatus: "partly_included", oneTimeMandatoryCostCents: 2000 };
    for (const mandatoryCosts of [null, "", "None", "No additional mandatory costs"]) {
      expect(listingSchema.safeParse({ ...offer, mandatoryCosts }).success).toBe(false);
    }
    const mandatoryCosts = "Electricity billed separately at €20 per month";
    expect(listingSchema.parse({ ...offer, mandatoryCosts }).mandatoryCosts).toBe(mandatoryCosts);
    expect(listingSchema.parse({ ...offer, hasAdditionalMandatoryCosts: undefined, mandatoryCosts }).mandatoryCosts).toBe(mandatoryCosts);
  });

  it("requires a regular or one-time amount for declared costs", () => {
    const offer = { ...base, hasAdditionalMandatoryCosts: true, mandatoryCosts: "Cleaning", utilityStatus: "included" };
    const missing = listingSchema.safeParse(offer);
    expect(missing.error?.issues[0]?.message).toBe("Enter a regular or one-time amount. An estimate is fine.");
    expect(listingSchema.safeParse({ ...offer, oneTimeMandatoryCostCents: 3000 }).success).toBe(true);
    expect(listingSchema.safeParse({ ...offer, recurringMandatoryCost: { cents: 3000, period: "week" } }).success).toBe(true);
    expect(listingSchema.safeParse({ ...offer, hasAdditionalMandatoryCosts: undefined }).success).toBe(true);
  });

  it("accepts city-based posts without requiring a personal pledge", () => {
    expect(listingSchema.safeParse(base).success).toBe(true);
    expect(listingSchema.safeParse({ ...base, fairRentPledge: false }).success).toBe(true);
    expect(listingSchema.safeParse({ ...base, fairRentPledge: true }).success).toBe(true);
  });
});

describe("ID check uploads", () => {
  it("only accepts the sender's own keys in the private id-checks folder", () => {
    const key = idCheckKey("u_anna", "image/jpeg");
    expect(key).toMatch(/^id-checks\/u_anna\/[0-9a-f-]{36}\.jpg$/);
    expect(isOwnIdCheckKey("u_anna", key)).toBe(true);
    expect(isOwnIdCheckKey("u_ben", key)).toBe(false);
    expect(isOwnIdCheckKey("u_anna", "id-checks/123e4567-e89b-12d3-a456-426614174000.jpg")).toBe(false); // old, unowned format
    expect(isOwnIdCheckKey("u_anna", "avatars/u_anna/123e4567-e89b-12d3-a456-426614174000.jpg")).toBe(false);
    expect(isOwnIdCheckKey("u_anna", "id-checks/u_anna/../u_ben/123e4567-e89b-12d3-a456-426614174000.jpg")).toBe(false);
    expect(() => idCheckKey("../x", "image/jpeg")).toThrow();
  });
});

describe("bot posts", () => {
  it("escapes titles so they can't break the message's HTML", () => {
    expect(escapeHtml("Room <b>&</b> more")).toBe("Room &lt;b&gt;&amp;&lt;/b&gt; more");
  });
});

import { currencyFor, currencySymbol } from "../currency";

describe("local currency", () => {
  it("follows the country", () => {
    expect(currencyFor("DE")).toBe("EUR");
    expect(currencyFor("pt")).toBe("EUR");
    expect(currencyFor("GB")).toBe("GBP");
    expect(currencyFor("US")).toBe("USD");
    expect(currencyFor("CH")).toBe("CHF");
    expect(currencyFor(null)).toBe("EUR");
  });

  it("has a symbol for labels", () => {
    expect(currencySymbol("EUR")).toBe("€");
    expect(currencySymbol("GBP")).toBe("£");
    expect(currencySymbol("USD")).toBe("$");
    expect(currencySymbol("CHF")).toBe("CHF");
  });
});

import { reviewOpen } from "../stays";

describe("when a review can be written", () => {
  it("opens on the move-out day, or right away without one", () => {
    expect(reviewOpen({ endsOn: 100 }, 99)).toBe(false);
    expect(reviewOpen({ endsOn: 100 }, 100)).toBe(true);
    expect(reviewOpen({ endsOn: null }, 1)).toBe(true);
  });
});
