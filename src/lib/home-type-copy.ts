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

/** What someone looks for and where, as the title of their card: "Entire home in Berlin". */
export function searchCardTitle(type: keyof typeof homeTypeCopy.en.options, city: string, locale: "en" | "de") {
  const what = type === "shared" ? (locale === "de" ? "Zimmer" : "Room") : publishedSearchHomeTypes[locale][type];
  return `${what} in ${city}`;
}
