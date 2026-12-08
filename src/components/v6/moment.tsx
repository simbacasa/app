"use client";

import { useState } from "react";
import { WindowTitleBar } from "./window-title-bar";

/**
 * Simba Moment: a restrained early-desktop window for a genuine positive
 * milestone (published, verified). Dismissible, announced politely, never
 * used for errors or forms.
 */
export function Moment({ title, children, className = "" }: {
  title: string; children: React.ReactNode; className?: string;
}) {
  const [open, setOpen] = useState(true);
  if (!open) return null;
  return (
    <div role="status" className={`v6-moment ${className}`}>
      <WindowTitleBar label="SimbaCasa" action={
        <button type="button" onClick={() => setOpen(false)} aria-label="Close"
                className="grid size-11 place-items-center -my-2 -mr-1.5 text-background hover:text-gold">
          <svg viewBox="0 0 12 12" width={12} height={12} aria-hidden fill="none" stroke="currentColor" strokeWidth={1.8}>
            <path d="M2.5 2.5l7 7M9.5 2.5l-7 7" />
          </svg>
        </button>
      } />
      <div className="px-4 py-4">
        <p className="font-medium">{title}</p>
        <div className="mt-1 text-sm text-ink-muted">{children}</div>
      </div>
    </div>
  );
}
