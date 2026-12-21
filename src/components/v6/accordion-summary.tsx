import { PixelIcon } from "@/components/brand/v2/analog";
import type { ReactNode } from "react";

/** Use inside a native details element so the browser manages keyboard and expanded state. */
export function AccordionSummary({ children, count }: { children: ReactNode; count?: number }) {
  return (
    <summary className="retro-accordion-summary">
      <span className="min-w-0">
        {children}{count ? <span className="tabular-nums"> ({count})</span> : null}
      </span>
      <PixelIcon name="chevron" size={16} className="retro-accordion-chevron shrink-0" />
    </summary>
  );
}
