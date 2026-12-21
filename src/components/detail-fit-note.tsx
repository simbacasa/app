import { FitMeter, FitReasons } from "./listing-card";
import type { DetailFit } from "@/lib/detail-fit";

/** The fit meter on a post's page, with what doesn't fit and against what. */
export function DetailFitNote({ fit, against, locale = "en" }: { fit: DetailFit; against: string; locale?: "en" | "de" }) {
  return (
    <div className="mt-4">
      <FitMeter percent={fit.percent} unknown={fit.unknown} locale={locale} />
      <FitReasons reasons={fit.reasons} locale={locale} />
      <p className="mt-1.5 text-sm text-ink-muted">{against}</p>
    </div>
  );
}
