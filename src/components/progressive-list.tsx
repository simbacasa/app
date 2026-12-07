"use client";

import { Children, useState, type ReactNode } from "react";

/**
 * Shows the first `initial` items and a "Show more" button for the rest, so a
 * long result list stays quick to scan on a phone. Everything is already on
 * the page (searches are capped server-side); this only paces the reading.
 */
export function ProgressiveList({
  children, initial = 8, step = 8, noun = "places",
}: { children: ReactNode; initial?: number; step?: number; noun?: string }) {
  const items = Children.toArray(children);
  const [shown, setShown] = useState(initial);
  const rest = items.length - shown;

  return (
    <>
      <div className="divide-y divide-[#E8E1D6] border-b border-[#E8E1D6]">{items.slice(0, shown)}</div>
      {rest > 0 && (
        <div className="mt-5 flex justify-center">
          <button type="button" onClick={() => setShown((n) => n + step)}
                  className="btn btn-secondary">
            Show {Math.min(step, rest)} more {noun}
            <span className="text-ink-muted font-normal">· {rest} left</span>
          </button>
        </div>
      )}
    </>
  );
}
