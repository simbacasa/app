"use client";

import { useExploreNavigate } from "@/components/explore/updates";
import { RetroDropdown } from "@/components/retro-dropdown";

export function ExploreSort({ current, newest, fit, locale, small = false }: {
  current: "newest" | "fit"; newest: string; fit?: string; locale: "en" | "de";
  /** Phones: only the choice itself, between the number and the view switch. */
  small?: boolean;
}) {
  const navigate = useExploreNavigate();
  const de = locale === "de";
  const options = [{ value: newest, label: de ? "Neueste" : "Newest" },
    ...(fit ? [{ value: fit, label: de ? "Beste Treffer" : "Best match" }] : [])];
  const value = current === "fit" && fit ? fit : newest;
  return <RetroDropdown label={de ? "Sortieren nach" : "Sort by"} value={value} options={options} className={small ? "explore-sort-small" : ""} showLabel={!small} shortLabel={de ? "Sortierung" : "Sort"}
    onChange={next => { if (next !== value) navigate(next); }} />;
}
