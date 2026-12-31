import { expect, it } from "vitest";
import { CONTACT_DETAILS_IN_POST, mentionsContactDetails } from "../contact-details";
import { listingSchema, requestSchema } from "../validation";

it("recognises phone numbers and @names", () => {
  for (const text of ["Call +49 176 12345678", "0176 12345678", "(030) 1234567", "Tel: 030 1234567", "0176/1234 5678", "write to @anna_b", "@anna_b"]) {
    expect(mentionsContactDetails(text), text).toBe(true);
  }
});

it("recognises links to chats and payments, and leaves other links alone", () => {
  for (const text of [
    "t.me/anna", "https://t.me/anna", "anna.t.me", "T.ME/anna", "telegram.me/anna", "tg://resolve?domain=anna", "https://wa.me/49176", "wa.me/49176",
    "chat.whatsapp.com/abc", "https://api.whatsapp.com/send", "paypal.me/anna", "https://www.paypal.com/paypalme/anna", "revolut.me/anna", "wise.com/pay/me/anna",
  ]) expect(mentionsContactDetails(text), text).toBe(true);
  for (const text of ["https://example.com/flat", "contact.me/anna", "anna@example.com", "I use Telegram", "PayPal is fine", "wise.com", "Let.me know", "bit.media"]) {
    expect(mentionsContactDetails(text), text).toBe(false);
  }
});

it("leaves dates, prices, postcodes and other numbers alone", () => {
  for (const text of [
    "01.02.2027 to 28.02.2027", "01/02/2027 - 28/02/2027", "2027-01-05", "€1,200 a month", "10115 Berlin", "01067 Dresden",
    "Meet @ 5pm", "hello@example.com", "2 rooms, 75 m²", null, undefined,
  ]) expect(mentionsContactDetails(text), String(text)).toBe(false);
});

it("asks the member to take them out of a home or a search", () => {
  const home = {
    title: "Bright Berlin flat", description: "Bright flat in Neukölln",
    publicLocation: { city: "Berlin", country: "DE", neighbourhood: "Neukölln" },
    priceNightCents: 5000, priceWeekCents: null, priceMonthCents: null,
    roomType: "whole_flat", flatmateCount: null, maxGuests: 2, flintaOnly: false, depositCents: 0,
    minNights: null, maxNights: null, blocks: [{ start: "2027-01-01", end: "2027-02-01" }],
    flexibleDays: [], photoKeys: [],
  };
  expect(listingSchema.safeParse(home).success).toBe(true);
  for (const change of [{ title: "Flat, ask @anna_b" }, { description: "Call 0176 12345678" }, { summary: "+49 176 12345678" }, { description: "Write to t.me/anna" }]) {
    expect(listingSchema.safeParse({ ...home, ...change }).error?.issues[0].message).toBe(CONTACT_DETAILS_IN_POST);
  }
  const search = {
    checkIn: "2027-01-01", checkOut: "2027-02-01", datesFlexible: false, city: "Berlin", country: "DE",
    cityLat: 52.5, cityLng: 13.4, areas: [], note: "Quiet and tidy", roomType: "either", guests: 1,
    withChildren: false, withPets: false, maxBudgetCents: null, budgetPeriod: "month", needsAnmeldung: false, flintaOnly: false,
  };
  expect(requestSchema.safeParse(search).success).toBe(true);
  expect(requestSchema.safeParse({ ...search, note: "Write to @anna_b" }).error?.issues[0].message).toBe(CONTACT_DETAILS_IN_POST);
});
