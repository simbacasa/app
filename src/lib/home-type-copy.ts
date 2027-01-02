export const homeTypeCopy = {
  en: {
    label: "Type of home",
    options: {
      whole_flat: "Entire home",
      shared: "Room in a shared home",
      either: "Either is fine",
    },
  },
  de: {
    label: "Art des Zuhauses",
    options: {
      whole_flat: "Ganzes Zuhause",
      shared: "Zimmer in einem geteilten Zuhause",
      either: "Beides ist in Ordnung",
    },
  },
} as const;


/** Published search criteria use a complete label outside the form context. */
export const publishedSearchHomeTypes = {
  en: { ...homeTypeCopy.en.options, either: "Room or entire home" },
  de: { ...homeTypeCopy.de.options, either: "Zimmer oder ganzes Zuhause" },
} as const;

/** What someone looks for and where, as the title of a search without one of its own: "Entire home in Berlin". */
export function searchCardTitle(type: keyof typeof homeTypeCopy.en.options, city: string, locale: "en" | "de") {
  // Short enough for the city to fit on a phone's card.
  const what = {
    en: { whole_flat: homeTypeCopy.en.options.whole_flat, shared: "Room", either: "Room or home" },
    de: { whole_flat: homeTypeCopy.de.options.whole_flat, shared: "Zimmer", either: publishedSearchHomeTypes.de.either },
  }[locale][type];
  return `${what} in ${city}`;
}
