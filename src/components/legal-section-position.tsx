"use client";

import { useEffect } from "react";

/** Restore legacy fragments, and realign the same section after translation. */
export function LegalSectionPosition({ aliases, fallback, locale }: {
  aliases: Record<string, string>;
  fallback?: string;
  locale: string;
}) {
  useEffect(() => {
    function alignSection() {
      const fragment = window.location.hash.slice(1);
      const id = Object.hasOwn(aliases, fragment) ? aliases[fragment] : fragment;
      const target = document.getElementById(id) ?? (fallback ? document.getElementById(fallback) : null);
      target?.scrollIntoView();
    }
    const frame = requestAnimationFrame(alignSection);
    window.addEventListener("hashchange", alignSection);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("hashchange", alignSection);
    };
  }, [aliases, fallback, locale]);
  return null;
}
