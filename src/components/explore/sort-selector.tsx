"use client";

import { useRouter } from "next/navigation";
import { RetroDropdown } from "@/components/retro-dropdown";

export function ExploreSort({ current, newest, fit, locale }: {
  current: "newest" | "fit"; newest: string; fit?: string; locale: "en" | "de";
}) {
  const router = useRouter();
  const de = locale === "de";
  const options = [{ value: newest, label: de ? "Neueste" : "Newest" },
    ...(fit ? [{ value: fit, label: de ? "Beste Treffer" : "Best match" }] : [])];
  const value = current === "fit" && fit ? fit : newest;
  return <RetroDropdown label={de ? "Sortieren nach" : "Sort by"} value={value} options={options} showLabel shortLabel={de ? "Sortierung" : "Sort"}
    onChange={next => { if (next !== value) router.push(next, { scroll: false }); }} />;
}
