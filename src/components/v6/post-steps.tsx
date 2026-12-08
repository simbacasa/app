"use client";

import { BackChevron, BackLink, backLinkClass } from "./back-link";

/**
 * The three-stage posting flow: 1 choose offer or search, 2 details,
 * 3 preview. Back always keeps what was typed (stage 3 → 2 is the same form).
 */
export function StepBar({ step, back }: { step: 1 | 2 | 3; back: string | (() => void) }) {
  return (
    <div className="mb-6 flex items-center justify-between">
      {typeof back === "string"
        ? <BackLink href={back} />
        : <button type="button" onClick={back} className={backLinkClass}><BackChevron />Back</button>}
      <span className="text-sm text-ink-muted" aria-label={`Step ${step} of 3`}>{step} of 3</span>
    </div>
  );
}

/** One fact in a preview: label left, value right, hairline below. */
export function PreviewRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-b border-[#E8E1D6] py-3 text-[0.9375rem]">
      <dt className="shrink-0 text-ink-muted">{label}</dt>
      <dd className="min-w-0 text-right font-medium">{children}</dd>
    </div>
  );
}

/** Says plainly that nothing is live yet. */
export function PreviewNote() {
  return (
    <p className="mt-4 text-sm text-ink-muted">
      This is a preview. Nothing is published until you press Publish.
    </p>
  );
}
