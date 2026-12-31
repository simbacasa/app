import { homeTypeCopy, publishedSearchHomeTypes } from "@/lib/home-type-copy";
import { compactDateRange } from "./dates";
import { formatRate, type BudgetPeriod } from "@/lib/pricing";
import { stayLengthLabel } from "@/lib/listing-rules";

export const listingDetailCopy = {
  en: {
    overview: "At a glance.", homeDetails: "Home details", searchCriteria: "Search criteria",
    available: "Available dates", noDates: "No dates posted yet.", viewCalendar: "View calendar",
    hideCalendar: "Hide calendar", previousMonth: "Previous month", nextMonth: "Next month",
    maybe: "Maybe", maybeHint: "Availability is uncertain for this day",
    availableKey: "Available", maybeKey: "Maybe. Get in touch",
    flatmates: (count: number) => `Shared with ${count} ${count === 1 ? "other person" : "other people"}`,
    roomWith: (count: number) => `Room in a home with ${count} ${count === 1 ? "other person" : "other people"}`,
    /** Beside the bed icon. `sleepsHint` completes it for screen readers. */
    sleeps: (count: number) => `Up to ${count} ${count === 1 ? "person" : "people"}`, sleepsHint: "Suitable for:",
    desiredStay: "Desired stay", stayOf: (length: string) => `For ${length}`,
    smoking: { Allowed: "Smoking allowed indoors", "Not allowed": "No smoking indoors", "Ask me": "Ask about smoking indoors" },
    floor: (floor: string) => /^[\d.]+$/.test(floor.trim()) ? `Floor ${floor.trim()}` : floor,
    deposit: (amount: string) => `${amount} deposit`, noDeposit: "No deposit",
    registration: "Address registration possible", noRegistration: "Address registration not possible",
    pets: "Pets welcome", flinta: "FLINTA only",
    requestedDates: "Requested dates", homeType: homeTypeCopy.en.label,
    preferredLocation: "Preferred location", budget: "Budget", upTo: "Up to",
    lookingIn: (city: string) => `Looking for a home in ${city}`,
    people: (count: number) => `${count} ${count === 1 ? "person" : "people"}`,
    nights: (count: number) => `${count} ${count === 1 ? "night" : "nights"}`,
    nightsOrMore: (count: number) => `${count}+ ${count === 1 ? "night" : "nights"}`,
    roomTypes: publishedSearchHomeTypes.en,
    flexibleDates: "Dates are flexible", children: "With children", withPets: "With a pet", needsRegistration: "Needs address registration",
    story: { offer: "About the home.", search: "What I'm looking for." },
  },
  de: {
    overview: "Auf einen Blick.", homeDetails: "Über die Unterkunft", searchCriteria: "Suchkriterien",
    available: "Verfügbare Zeiträume", noDates: "Noch keine Termine eingetragen.", viewCalendar: "Kalender anzeigen",
    hideCalendar: "Kalender ausblenden", previousMonth: "Vorheriger Monat", nextMonth: "Nächster Monat",
    maybe: "Vielleicht", maybeHint: "Dieser Tag steht noch nicht fest",
    availableKey: "Verfügbar", maybeKey: "Vielleicht. Frag bei der gastgebenden Person nach",
    flatmates: (count: number) => `Geteilt mit ${count} ${count === 1 ? "weiteren Person" : "weiteren Personen"}`,
    roomWith: (count: number) => `WG-Zimmer mit ${count} ${count === 1 ? "weiteren Person" : "weiteren Personen"}`,
    sleeps: (count: number) => `Bis zu ${count} ${count === 1 ? "Person" : "Personen"}`, sleepsHint: "Geeignet für:",
    desiredStay: "Gewünschter Aufenthalt", stayOf: (length: string) => `Für ${length}`,
    smoking: { Allowed: "Rauchen drinnen erlaubt", "Not allowed": "Kein Rauchen drinnen", "Ask me": "Rauchen drinnen: bitte nachfragen" },
    floor: (floor: string) => /^[\d.]+$/.test(floor.trim()) ? `Etage ${floor.trim()}` : floor,
    deposit: (amount: string) => `${amount} Kaution`, noDeposit: "Keine Kaution",
    registration: "Anmeldung möglich", noRegistration: "Keine Anmeldung",
    pets: "Haustiere willkommen", flinta: "Nur FLINTA",
    requestedDates: "Gesuchter Zeitraum", homeType: homeTypeCopy.de.label,
    preferredLocation: "Bevorzugter Ort", budget: "Budget", upTo: "Bis zu",
    lookingIn: (city: string) => `Wohnungsgesuch in ${city}`,
    people: (count: number) => `${count} ${count === 1 ? "Person" : "Personen"}`,
    nights: (count: number) => `${count} ${count === 1 ? "Nacht" : "Nächte"}`,
    nightsOrMore: (count: number) => `ab ${count} ${count === 1 ? "Nacht" : "Nächten"}`,
    roomTypes: publishedSearchHomeTypes.de,
    flexibleDates: "Flexible Reisedaten", children: "Mit Kindern", withPets: "Mit Haustier", needsRegistration: "Anmeldung benötigt",
    story: { offer: "Über das Zuhause.", search: "Was ich suche." },
  },
};

export type ListingLocale = keyof typeof listingDetailCopy;

export function listingStayLength(min: number | null, max: number | null, locale: ListingLocale) {
  if (locale === "en") return stayLengthLabel(min, max);
  if (min === null && max === null) return "Beliebige Aufenthaltsdauer";
  if (min !== null && max !== null && min !== max) return `${min} bis ${max} Nächte`;
  const count = min ?? max!;
  const prefix = min !== null && max !== null ? "" : min !== null ? "Mindestens " : "Bis zu ";
  return `${prefix}${listingDetailCopy.de.nights(count)}`;
}

export function listingDateRange(start: number, end: number, locale: ListingLocale = "en") {
  return compactDateRange(start, end, locale);
}

export function listingDetailRate(cents: number, period: BudgetPeriod, currency: string, locale: ListingLocale) {
  return formatRate(cents, period, currency, locale);
}
