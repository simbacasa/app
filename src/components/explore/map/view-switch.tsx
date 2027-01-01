"use client";

import { useEffect, useRef } from "react";
import { PixelIcon } from "@/components/brand/v2/analog";
import { ExploreLink } from "../updates";

/** The same posts as cards or on a map. */
export function ViewSwitch({ map, hrefs, de }: { map: boolean; hrefs: { list: string; map: string }; de: boolean }) {
  const nav = useRef<HTMLElement>(null);
  const before = useRef(map);
  // Phones: the filters fill the screen, so the other view glides up below this row: the map, or the whole first card.
  useEffect(() => {
    const switched = map !== before.current;
    before.current = map;
    if (switched && matchMedia("(max-width: 767px)").matches) nav.current?.scrollIntoView({ block: "start",
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }, [map]);
  return <nav ref={nav} aria-label={de ? "Ansicht" : "View"} className="explore-view">
    {(["list", "map"] as const).map(view => (
      <ExploreLink key={view} href={hrefs[view]} aria-current={(view === "map") === map ? "true" : undefined}>
        <PixelIcon name={view} size={16} />
        <span>{view === "list" ? (de ? "Karten" : "Cards") : (de ? "Landkarte" : "Map")}</span>
      </ExploreLink>
    ))}
  </nav>;
}
