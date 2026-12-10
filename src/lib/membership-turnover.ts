import { z } from "zod";

const cents = z.number().int().nonnegative().max(100_000_000_000);
const snapshot = z.object({
  asOf: z.iso.datetime(),
  year: z.number().int().min(2000).max(9999),
  domesticNetCents: cents,
  euB2cRelevantNetCents: cents,
  otherInternationalNetCents: cents,
  b2bNetCents: cents,
  externalRelevantNetCents: cents.nullable(),
});

export const EU_TURNOVER_REVIEW_CENTS = 900_000;
const EU_TURNOVER_LIMIT_CENTS = 1_000_000;

export function turnoverReview(now = new Date(), input = process.env.MEMBERSHIP_TURNOVER_REPORT) {
  const year = Number(new Intl.DateTimeFormat("en", { timeZone: "Europe/Berlin", year: "numeric" }).format(now));
  let rows: z.infer<typeof snapshot>[] = [];
  if (input) {
    try {
      const parsed = z.array(snapshot).max(2).safeParse(JSON.parse(input));
      if (parsed.success && new Set(parsed.data.map((row) => row.year)).size === parsed.data.length) rows = parsed.data;
    } catch {
      // Invalid reports remain missing and require review.
    }
  }
  const years = [year, year - 1].map((period) => {
    const row = rows.find((entry) => entry.year === period);
    return {
      year: period,
      report: row ?? null,
      relevantNetCents: row && row.externalRelevantNetCents !== null
        ? row.euB2cRelevantNetCents + row.externalRelevantNetCents : null,
    };
  });
  const highest = Math.max(0, ...years.map(({ report, relevantNetCents }) => relevantNetCents ?? report?.euB2cRelevantNetCents ?? 0));
  const missing = years.some(({ relevantNetCents }) => relevantNetCents === null);
  const asOf = Date.parse(years[0].report?.asOf ?? "");
  const stale = !Number.isFinite(asOf) || asOf > now.getTime() || now.getTime() - asOf > 86_400_000;
  const level = highest >= EU_TURNOVER_LIMIT_CENTS ? "threshold"
    : highest >= EU_TURNOVER_REVIEW_CENTS ? "urgent"
    : highest >= 800_000 ? "warning" : "none";
  return { years, level, missing, stale };
}

/** A conservative hold during an approved cross-border pilot with incomplete or high turnover. */
export function crossBorderTurnoverHold(now = new Date(), input = process.env.MEMBERSHIP_TURNOVER_REPORT, grossCents = 0): boolean {
  const review = turnoverReview(now, input);
  const currentNet = review.years[0].relevantNetCents ?? 0;
  // Gross is an upper bound on the net contribution while location/tax is unresolved.
  return review.missing || review.stale || review.level === "urgent" || review.level === "threshold"
    || currentNet + grossCents >= EU_TURNOVER_LIMIT_CENTS;
}
