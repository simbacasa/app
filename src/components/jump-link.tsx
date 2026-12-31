"use client";

import type { ReactNode } from "react";

/** A link to a heading further down the same page. It glides there, unless less motion is preferred. */
export function JumpLink({ to, className = "v6-link", children }: { to: string; className?: string; children: ReactNode }) {
  return <a href={`#${to}`} className={className} onClick={event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    const target = document.getElementById(to);
    if (!target) return;
    event.preventDefault();
    target.focus({ preventScroll: true });
    target.scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
  }}>{children}</a>;
}
