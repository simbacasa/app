"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

/** Unfolds further reviews in place and moves the focus to the first of them. */
export function MoreReviews({ count, children }: { count: number; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const list = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (open) list.current?.focus({ preventScroll: true });
  }, [open]);

  if (open) return <div ref={list} tabIndex={-1} role="group" aria-label="More reviews" className="space-y-2 outline-none">{children}</div>;
  return (
    <button type="button" className="v6-link action-text mx-2 inline-flex min-h-11 items-center text-left text-sm" onClick={() => setOpen(true)}>
      {count === 1 ? "Show one more review" : `Show ${count} more reviews`}
    </button>
  );
}
