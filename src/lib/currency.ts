/**
 * Prices are in the local currency, the way posts in the group quote them:
 * £ in London, $ in New York. A place's currency follows its country, and a
 * search's follows the city searched. Client-safe.
 */

const EURO = [
  "AT", "BE", "HR", "CY", "EE", "FI", "FR", "DE", "GR", "IE", "IT", "LV", "LT",
  "LU", "MT", "NL", "PT", "SK", "SI", "ES", "BG", "AD", "MC", "SM", "VA", "ME", "XK",
];

const BY_COUNTRY: Record<string, string> = {
  GB: "GBP", US: "USD", CH: "CHF", LI: "CHF", DK: "DKK", SE: "SEK", NO: "NOK",
  IS: "ISK", PL: "PLN", CZ: "CZK", HU: "HUF", RO: "RON", RS: "RSD",
  AL: "ALL", MK: "MKD", BA: "BAM", TR: "TRY", UA: "UAH", GE: "GEL", AM: "AMD",
  IL: "ILS", AE: "AED", MA: "MAD", EG: "EGP", ZA: "ZAR", KE: "KES",
  CA: "CAD", MX: "MXN", BR: "BRL", AR: "ARS", CL: "CLP", CO: "COP", PE: "PEN",
  UY: "UYU", CR: "CRC", AU: "AUD", NZ: "NZD", JP: "JPY", KR: "KRW", CN: "CNY",
  HK: "HKD", TW: "TWD", SG: "SGD", TH: "THB", VN: "VND", ID: "IDR", MY: "MYR",
  PH: "PHP", IN: "INR", LK: "LKR",
};

const listingCurrencies = ["EUR", "USD", "GBP", ...Object.values(BY_COUNTRY)];
export const supportedCurrencies = [...new Set(listingCurrencies)];
export const budgetCurrencies = ["EUR", "USD"] as const;

export function currencyOptions(primary: readonly string[], fallback: readonly string[] = []) {
  return [...new Set([...primary, ...fallback])].map(code => ({ value: code, label: code }));
}

/** ISO 4217 code for a country (ISO 3166-1 alpha-2). Euros if we don't know it. */
export function currencyFor(country: string | null | undefined): string {
  const c = (country ?? "").toUpperCase();
  if (EURO.includes(c)) return "EUR";
  return BY_COUNTRY[c] ?? "EUR";
}

const formatters = new Map<string, Intl.NumberFormat>();

/** "€40", "£40", "$40", "CHF 40": whole units, the local symbol. */
export function formatMoney(cents: number, currency: string, exact = false, locale: "en" | "de" = "en"): string {
  const digits = exact && Math.round(cents) % 100 !== 0 ? 2 : 0;
  const key = `${locale}:${currency}:${digits}`;
  let f = formatters.get(key);
  if (!f) {
    f = new Intl.NumberFormat(locale === "de" ? "de-DE" : "en-GB", {
      style: "currency", currency, currencyDisplay: "narrowSymbol", minimumFractionDigits: digits, maximumFractionDigits: digits,
    });
    formatters.set(key, f);
  }
  return f.format(cents / 100);
}

/** Just the symbol, for labels and input suffixes: "€", "£", "CHF". */
export function currencySymbol(currency: string): string {
  return formatMoney(0, currency).replace(/[\d\s.,]/g, "") || currency;
}

const DOLLARS = ["USD", "CAD", "AUD", "NZD", "HKD", "SGD", "TWD", "MXN", "ARS", "CLP", "COP"];
const NAMED_CURRENCIES: readonly [RegExp, readonly string[]][] = [
  [/€|\beuros?\b|\beur\b/i, ["EUR"]],
  [/£|\bpounds?\b|\bgbp\b/i, ["GBP"]],
  [/\bchf\b|\bfranken\b/i, ["CHF"]],
  [/\busd\b/i, ["USD"]],
  [/\$/, DOLLARS],
];

/** Whether a post names a currency other than the one its city uses, so its prices can't be taken over as they are. */
export function namesOtherCurrency(post: string, currency: string): boolean {
  return NAMED_CURRENCIES.some(([name, codes]) => name.test(post) && !codes.includes(currency));
}
