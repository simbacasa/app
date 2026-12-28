/** Whose post a match is compared with: the reader's search, their home, or the filters they set. */
export type MatchAgainst = "search" | "home" | "filters";
/** fits: nothing is off. open: nothing is known to be off, but a detail is missing. almost: something is off. */
export type MatchLevel = "fits" | "open" | "almost";

/** A match with only missing details is always 99%; anything lower has a known difference. */
export function matchLevel(percent: number, unknown = false): MatchLevel {
  return percent === 100 ? "fits" : unknown && percent === 99 ? "open" : "almost";
}

const copy = {
  en: {
    against: { search: "your search", home: "your home", filters: "your filters" },
    level: {
      fits: (own: string) => `Fits ${own}`,
      open: (own: string) => `Could fit ${own}`,
      almost: (own: string) => `Almost fits ${own}`,
    },
  },
  de: {
    against: { search: "deiner Suche", home: "deinem Zuhause", filters: "deinen Filtern" },
    level: {
      fits: (own: string) => `Passt zu ${own}`,
      open: (own: string) => `Könnte zu ${own} passen`,
      almost: (own: string) => `Passt fast zu ${own}`,
    },
  },
} as const;

/** "Could fit your home": says what it was compared with, so the reader gets the connection. */
export function matchStatus(level: MatchLevel, against: MatchAgainst, locale: "en" | "de" = "en"): string {
  return copy[locale].level[level](copy[locale].against[against]);
}
