"use client";

import Link from "next/link";

/**
 * The three-stage posting flow: 1 choose offer or search, 2 details,
 * 3 preview. Back always keeps what was typed (stage 3 → 2 is the same form).
 */
export function StepBar({ step, back }: { step: 1 | 2 | 3; back: string | (() => void) }) {
  const cls = "inline-flex min-h-11 items-center gap-1.5 font-medium text-petrol";
  return (
    <div className="mb-6 flex items-center justify-between">
      {typeof back === "string"
        ? <Link href={back} className={cls}><Chevron />Back</Link>
        : <button type="button" onClick={back} className={cls}><Chevron />Back</button>}
      <span className="text-sm text-ink-muted" aria-label={`Step ${step} of 3`}>{step} of 3</span>
    </div>
  );
}

function Chevron() {
  return (
    <svg viewBox="0 0 12 12" width={12} height={12} aria-hidden fill="none" stroke="currentColor"
         strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round"><path d="M7.5 2.5L4 6l3.5 3.5" /></svg>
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
