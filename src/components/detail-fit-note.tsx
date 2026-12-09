import { FitMeter } from "./listing-card";
import type { DetailFit } from "@/lib/detail-fit";

/** The fit meter on a post's page, with what doesn't fit and against what. */
export function DetailFitNote({ fit, against }: { fit: DetailFit; against: string }) {
  return (
    <div className="mt-4">
      <FitMeter percent={fit.percent} />
      <p className="mt-1 text-sm text-ink-muted">{against}</p>
      {fit.reasons.length > 0 && (
        <p className="mt-2 border-l-2 border-gold pl-3 text-sm text-ink">{fit.reasons.join(" · ")}</p>
      )}
    </div>
  );
}
