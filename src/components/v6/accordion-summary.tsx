import type { ReactNode } from "react";

/** Use inside a native details element so the browser manages keyboard and expanded state. */
export function AccordionSummary({ children, count }: { children: ReactNode; count?: number }) {
  return (
    <summary className="retro-accordion-summary">
      <span className="min-w-0">
        {children}{count ? <span className="tabular-nums"> ({count})</span> : null}
      </span>
      <svg aria-hidden="true" viewBox="0 0 16 16" fill="none" stroke="currentColor"
        strokeWidth="2" className="retro-accordion-chevron size-4 shrink-0">
        <path d="m3 6 5 5 5-5" />
      </svg>
    </summary>
  );
}
