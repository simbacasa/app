import type { RateSnapshot } from "./exchange-rates";

const endpoint = "https://api.frankfurter.dev/v2/rates?base=EUR";

async function ratesFrom(url: string) {
  const rates: Record<string, { referenceDate: string; rate: number }> = Object.create(null);
  try {
    const response = await fetch(url, { next: { revalidate: 86400 }, signal: AbortSignal.timeout(5000) });
    if (!response.ok) return rates;
    const observations: unknown = await response.json();
    if (!Array.isArray(observations)) return rates;
    for (const row of observations) {
      if (row?.base !== "EUR" || typeof row.quote !== "string" || !/^[A-Z]{3}$/.test(row.quote)
        || typeof row.date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(row.date)
        || !Number.isFinite(row.rate) || row.rate <= 0) continue;
      if (!rates[row.quote] || rates[row.quote].referenceDate < row.date) {
        rates[row.quote] = { referenceDate: row.date, rate: row.rate };
      }
    }
  } catch { /* No rates: comparisons stay unknown. */ }
  return rates;
}

/**
 * The ECB's rates, and for currencies it doesn't publish (such as AED, MAD or
 * COP) Frankfurter's average across central banks.
 */
export async function exchangeRateSnapshot(): Promise<RateSnapshot | null> {
  const [ecb, blended] = await Promise.all([ratesFrom(`${endpoint}&providers=ecb`), ratesFrom(endpoint)]);
  const rates = { ...blended, ...ecb };
  return Object.keys(rates).length
    ? { source: Object.keys(ecb).length ? "Frankfurter / ECB" : "Frankfurter", rates } : null;
}
