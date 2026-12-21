import type { PropertyDetails } from "./property-details";

export const addressRegistrationCopy = {
  en: {
    label: "Address registration", possible: "Possible", unavailable: "Not possible",
    arrangement: "By arrangement", unspecified: "Not specified",
    question: "Can the resident officially register this address as their place of residence?",
    needs: "Needs address registration", required: "I need address registration",
  },
  de: {
    label: "Anmeldung", possible: "Möglich", unavailable: "Nicht möglich",
    arrangement: "Nach Absprache", unspecified: "Nicht angegeben",
    question: "Kann die Person diese Adresse offiziell als Wohnsitz anmelden?",
    needs: "Anmeldung benötigt", required: "Ich benötige eine Anmeldung",
  },
} as const;

export type RegistrationStatus = "possible" | "unavailable" | "arrangement" | "unspecified";

export function addressRegistrationStatus(confirmed: boolean, details?: PropertyDetails | null): RegistrationStatus {
  if (details?.registrationPossible === true) return "possible";
  if (details?.registrationPossible === false) return "unavailable";
  if (details?.registrationByArrangement) return "arrangement";
  if (confirmed) return "possible";
  return "unspecified";
}

export function addressRegistrationLabel(status: RegistrationStatus, locale: keyof typeof addressRegistrationCopy) {
  const copy = addressRegistrationCopy[locale];
  return `${copy.label} · ${copy[status]}`;
}
