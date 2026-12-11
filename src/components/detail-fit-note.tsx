import { FitMeter, FitReasons } from "./listing-card";
import type { DetailFit } from "@/lib/detail-fit";

/** The fit meter on a post's page, with what doesn't fit and against what. */
export function DetailFitNote({ fit, against }: { fit: DetailFit; against: string }) {
  return (
    <div className="mt-4">
      <FitMeter percent={fit.percent} unknown={fit.unknown} />
      <FitReasons reasons={fit.reasons} />
      <p className="mt-1.5 text-sm text-ink-muted">{against}</p>
    </div>
  );
}
