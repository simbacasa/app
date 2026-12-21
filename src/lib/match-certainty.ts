export function requiresMatchConfirmation(flexibleNights: number, capacityUnknown: boolean) {
  return flexibleNights > 0 || capacityUnknown;
}

export function matchConfirmationReasons(flexibleNights: number, capacityUnknown: boolean, locale: "en" | "de" = "en") {
  const reasons: string[] = [];
  if (flexibleNights > 0) reasons.push(locale === "de" ? "Einige Tage nach Absprache." : "Some dates are by agreement.");
  if (capacityUnknown) reasons.push(locale === "de" ? "Die Belegung wurde nicht angegeben." : "The host hasn’t specified how many people can stay.");
  return reasons;
}
