const nouns = {
  homes: { en: ["home", "homes"], de: ["Wohnangebot", "Wohnangebote"] },
  people: { en: ["home search", "home searches"], de: ["Gesuch", "Gesuche"] },
};

/** How many posts a search found, so people see it worked without a search button. */
export function resultCount(tab: "homes" | "people", count: number, { fits = false, locale = "en" }: {
  /** Only posts that fit everything entered are counted. */
  fits?: boolean;
  locale?: "en" | "de";
} = {}): string {
  const de = locale === "de";
  const found = `${count} ${nouns[tab][locale][count === 1 ? 0 : 1]}`;
  if (fits) {
    const what = tab === "homes" ? (de ? "deiner Suche" : "your search") : (de ? "deinen Filtern" : "your filters");
    return de ? `${found} ${count === 1 ? "passt" : "passen"} zu ${what}` : `${found} ${count === 1 ? "fits" : "fit"} ${what}`;
  }
  return found;
}
