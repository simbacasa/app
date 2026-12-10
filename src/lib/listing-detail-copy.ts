import { compactDateRange } from "./dates";
import { formatMoney, formatRate, type PricePeriod } from "@/lib/pricing";
import { stayLengthLabel } from "@/lib/listing-rules";

export const listingDetailCopy = {
  en: {
    overview: "At a glance.", homeDetails: "Home details", searchCriteria: "Search criteria",
    available: "Available dates", noDates: "No dates posted yet.", viewCalendar: "View calendar",
    hideCalendar: "Hide calendar", previousMonth: "Previous month", nextMonth: "Next month",
    maybe: "Maybe", maybeHint: "The host isn’t certain about this day",
    availableKey: "Available", maybeKey: "Maybe. Ask the host",
    wholeFlat: "Whole flat", sharedFlat: "Shared flat",
    flatmates: (count: number) => `Shared with ${count} ${count === 1 ? "flatmate" : "flatmates"}`,
    sleeps: (count: number) => `Sleeps ${count}`,
    deposit: (amount: string) => `${amount} deposit`, noDeposit: "No deposit",
    registration: "Anmeldung possible", noRegistration: "No Anmeldung",
    pets: "Pets welcome", flinta: "FLINTA only",
    requestedDates: "Requested dates", homeType: "Preferred home type",
    preferredLocation: "Preferred location", budget: "Budget", upTo: "Up to",
    lookingIn: (city: string) => `Looking for a home in ${city}`,
    people: (count: number) => `${count} ${count === 1 ? "person" : "people"}`,
    nights: (count: number) => `${count} ${count === 1 ? "night" : "nights"}`,
    roomTypes: { either: "A room or a whole flat", whole_flat: "A whole flat", shared: "A room in a shared flat" },
    flexibleDates: "Dates are flexible", children: "With children", withPets: "With a pet", needsRegistration: "Needs Anmeldung",
    story: { offer: "About the home.", search: "What I'm looking for." },
  },
  de: {
    overview: "Auf einen Blick.", homeDetails: "Über die Unterkunft", searchCriteria: "Suchkriterien",
    available: "Verfügbare Zeiträume", noDates: "Noch keine Termine eingetragen.", viewCalendar: "Kalender anzeigen",
    hideCalendar: "Kalender ausblenden", previousMonth: "Vorheriger Monat", nextMonth: "Nächster Monat",
    maybe: "Vielleicht", maybeHint: "Dieser Tag steht noch nicht fest",
    availableKey: "Verfügbar", maybeKey: "Vielleicht. Frag bei der gastgebenden Person nach",
    wholeFlat: "Ganze Wohnung", sharedFlat: "Wohngemeinschaft",
    flatmates: (count: number) => `WG mit ${count} ${count === 1 ? "weiteren Person" : "weiteren Personen"}`,
    sleeps: (count: number) => `${count} ${count === 1 ? "Schlafplatz" : "Schlafplätze"}`,
    deposit: (amount: string) => `${amount} Kaution`, noDeposit: "Keine Kaution",
    registration: "Anmeldung möglich", noRegistration: "Keine Anmeldung",
    pets: "Haustiere willkommen", flinta: "Nur FLINTA",
    requestedDates: "Gesuchter Zeitraum", homeType: "Bevorzugte Wohnform",
    preferredLocation: "Bevorzugter Ort", budget: "Budget", upTo: "Bis zu",
    lookingIn: (city: string) => `Wohnungsgesuch in ${city}`,
    people: (count: number) => `${count} ${count === 1 ? "Person" : "Personen"}`,
    nights: (count: number) => `${count} ${count === 1 ? "Nacht" : "Nächte"}`,
    roomTypes: { either: "Ein Zimmer oder eine ganze Wohnung", whole_flat: "Eine ganze Wohnung", shared: "Ein WG-Zimmer" },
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

export function listingDetailRate(cents: number, period: PricePeriod, currency: string, locale: ListingLocale) {
  if (locale === "en") return formatRate(cents, period, currency);
  const unit = { night: "Nacht", week: "Woche", month: "Monat" }[period];
  return `${formatMoney(cents, currency)} / ${unit}`;
}
