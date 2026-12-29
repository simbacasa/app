const nouns = {
  homes: { en: ["home", "homes"], de: ["Wohnangebot", "Wohnangebote"] },
  people: { en: ["home search", "home searches"], de: ["Gesuch", "Gesuche"] },
};

/** How many posts a search found, so people see it worked without a search button. */
export function resultCount(tab: "homes" | "people", count: number, { place, around = false, fits = false, locale = "en" }: {
  place?: string | null;
  /** The search also covers the places next to it. */
  around?: boolean;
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
  if (!place) return found;
  return `${found} ${around ? (de ? "in und um" : "in and around") : "in"} ${place}`;
}

/** Phones have this number on the button below the filters instead. */
export function ResultCount({ tab, count, className = "mt-4", ...options }: {
  tab: "homes" | "people"; count: number; className?: string;
} & NonNullable<Parameters<typeof resultCount>[2]>) {
  return <p role="status" className={`${className} explore-lit max-md:hidden font-semibold text-petrol-deep`}>{resultCount(tab, count, options)}</p>;
}
