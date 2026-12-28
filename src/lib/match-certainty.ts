export function requiresMatchConfirmation(flexibleNights: number, capacityUnknown: boolean) {
  return flexibleNights > 0 || capacityUnknown;
}

/** What a home's post leaves open, said to whoever reads it: its own host, or someone looking. */
export function matchConfirmationReasons(flexibleNights: number, capacityUnknown: boolean, locale: "en" | "de" = "en", reader: "seeker" | "host" = "seeker") {
  const de = locale === "de";
  const host = reader === "host";
  const reasons: string[] = [];
  if (flexibleNights > 0) reasons.push(host
    ? de ? "Einige deiner Tage sind nach Absprache." : "Some of your dates are by agreement."
    : de ? "Einige Tage sind nach Absprache. Frag nach." : "Some dates are by agreement. Ask the host.");
  if (capacityUnknown) reasons.push(host
    ? de ? "In deinem Beitrag steht nicht, für wie viele Personen Platz ist." : "Your post doesn’t say how many people can stay."
    : de ? "Frag, für wie viele Personen Platz ist." : "Ask the host how many people can stay.");
  return reasons;
}
