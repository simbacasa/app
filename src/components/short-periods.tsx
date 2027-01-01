import { shortPeriods } from "@/lib/dates";

type Periods = readonly { startDay: number; endDay: number }[];

/** Letters that fit, from a full card down to a very narrow one. globals.css picks the one with room. */
const lengths = { full: 40, medium: 33, small: 26, tiny: 0 };

function Written({ periods, locale, letters }: { periods: Periods; locale: "en" | "de"; letters: number }) {
  const { shown, rest } = shortPeriods(periods, locale, letters);
  const more = locale === "de" ? `und ${rest} ${rest === 1 ? "weiterer Zeitraum" : "weitere Zeiträume"}` : `and ${rest} more ${rest === 1 ? "period" : "periods"}`;
  return <>
    {shown.map((dates, index) => <span key={dates}>{index > 0 && " "}<span className="whitespace-nowrap">{dates}{index < shown.length - 1 && ","}</span></span>)}
    {rest > 0 && <> <span aria-hidden className="text-ink-muted">+{rest}</span><span className="sr-only">{more}</span></>}
  </>;
}

/**
 * All periods of a post in short, with "+2" at the end when more don't fit. The post shows every date in full.
 * `fitted` is for cards that keep the dates on one line: a narrower card shows fewer periods instead of cutting one off.
 */
export function ShortPeriods({ periods, locale, fitted = false }: { periods: Periods; locale: "en" | "de"; fitted?: boolean }) {
  if (!fitted || periods.length < 2) return <Written periods={periods} locale={locale} letters={lengths.full} />;
  const versions = new Map<string, { letters: number; fits: string[] }>();
  for (const [fit, letters] of Object.entries(lengths)) {
    const key = shortPeriods(periods, locale, letters).shown.join();
    const version = versions.get(key) ?? { letters, fits: [] };
    version.fits.push(fit);
    versions.set(key, version);
  }
  return [...versions.values()].map(({ letters, fits }) => <span key={letters} data-periods-fit={fits.join(" ")}>
    <Written periods={periods} locale={locale} letters={letters} />
  </span>);
}
