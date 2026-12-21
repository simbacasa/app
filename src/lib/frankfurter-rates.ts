import type { RateSnapshot } from "./exchange-rates";

const endpoint = "https://api.frankfurter.dev/v2/rates?base=EUR&providers=ecb";

export async function exchangeRateSnapshot(): Promise<RateSnapshot | null> {
  try {
    const response = await fetch(endpoint, { next: { revalidate: 86400 }, signal: AbortSignal.timeout(5000) });
    if (!response.ok) return null;
    const observations: unknown = await response.json();
    if (!Array.isArray(observations)) return null;
    const rates: Record<string, { referenceDate: string; rate: number }> = Object.create(null);
    for (const row of observations) {
      if (row?.base !== "EUR" || typeof row.quote !== "string" || !/^[A-Z]{3}$/.test(row.quote)
        || typeof row.date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(row.date)
        || !Number.isFinite(row.rate) || row.rate <= 0) continue;
      if (!rates[row.quote] || rates[row.quote].referenceDate < row.date) {
        rates[row.quote] = { referenceDate: row.date, rate: row.rate };
      }
    }
    return Object.keys(rates).length ? { source: "Frankfurter / ECB", rates } : null;
  } catch { return null; }
}
