"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Icon } from "@/components/v3/kit";
import { usePathname, useSearchParams } from "next/navigation";
import { useExploreNavigate } from "@/components/explore/updates";
import { PlaceInput } from "@/components/place-input";
import { RetroDropdown } from "@/components/retro-dropdown";
import { rememberExplorePlace } from "@/lib/explore-place";
import { exploreRadii } from "@/lib/explore-radius";
import { citySurroundings, destinationScopeName } from "@/lib/noticeglobe-scope";
import { noticeGlobeCityKey } from "@/lib/noticeglobe-featured";
import type { GlobeDestination } from "@/lib/noticeglobe-destinations";
import type { PlaceSuggestion } from "@/lib/geo";

type FilterDestination = Pick<GlobeDestination, "name" | "country" | "lat" | "lng" | "kind" | "locations">;

export function LocationFilter({ city, cityLabel, destination }: {
  city: string; cityLabel: string; destination?: FilterDestination;
}) {
  const update = useExploreNavigate();
  const pathname = usePathname();
  const params = useSearchParams();
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const viewport = window.visualViewport;
    function position() {
      const box = trigger.current?.getBoundingClientRect();
      const menu = panel.current;
      if (!box || !menu) return;
      const left = viewport?.offsetLeft ?? 0;
      const top = viewport?.offsetTop ?? 0;
      const right = left + (viewport?.width ?? innerWidth);
      const bottom = top + (viewport?.height ?? innerHeight);
      const width = Math.min(Math.max(290, box.width), right - left - 16);
      const below = bottom - box.bottom - 12;
      const above = box.top - top - 12;
      const opensAbove = below < 240 && above > below;
      menu.style.width = `${width}px`;
      menu.style.left = `${Math.max(left + 8, Math.min(box.left, right - width - 8))}px`;
      menu.style.maxHeight = `${Math.max(0, opensAbove ? above : below)}px`;
      menu.style.top = opensAbove ? "auto" : `${box.bottom + 4}px`;
      menu.style.bottom = opensAbove ? `${innerHeight - box.top + 4}px` : "auto";
    }
    position();
    window.addEventListener("scroll", position, true);
    window.addEventListener("resize", position);
    viewport?.addEventListener("resize", position);
    viewport?.addEventListener("scroll", position);
    return () => {
      window.removeEventListener("scroll", position, true);
      window.removeEventListener("resize", position);
      viewport?.removeEventListener("resize", position);
      viewport?.removeEventListener("scroll", position);
    };
  }, [open]);
  const german = params.get("lang") === "de";
  const lat = params.get("boardLat") ?? destination?.lat.toString() ?? params.get("lat");
  const lng = params.get("boardLng") ?? destination?.lng.toString() ?? params.get("lng");
  const radius = params.get("radiusKm") ?? "";
  const grouped = params.get("boardDestination") === "1";
  const hasSurroundings = destination && citySurroundings(destination);
  const area = grouped ? params.get("boardDestinationArea") ?? "" : hasSurroundings ? "city" : "exact";
  // "This place only" means homes filed under the region's own name, such as the town of Rhodes.
  const ownName = area === "exact" || destination?.locations.some(place => place.name === destination.name);
  const areas = destination ? [
    { value: "", label: destinationScopeName(destination, undefined, german) },
    ...(hasSurroundings ? [
      { value: "city", label: destination.name },
      { value: "surroundings", label: german ? "Umgebung" : "Surroundings" },
    ] : []),
    ...(!hasSurroundings && ownName ? [{ value: "exact", label: german ? "Nur dieser Ort" : "This place only" }] : []),
    ...destination.locations.filter(place => place.name !== destination.name).map(place =>
      ({ value: noticeGlobeCityKey(place.name, place.country), label: place.name })),
  ] : [];

  const centreName = grouped && area && area !== "city" && area !== "surroundings"
    ? areas.find(option => option.value === area)?.label ?? city
    : city;
  const scopeLabel = radius && centreName ? `${centreName} · ${radius} km`
    : grouped ? areas.find(option => option.value === area)?.label ?? city
    : cityLabel;
  const label = german ? "Ort" : "Location";
  const invitation = german ? "Wo? Stadt eingeben" : "Where? Type a city";

  function navigate(next: URLSearchParams) {
    next.delete("n");
    next.delete("filters");
    rememberExplorePlace(next);
    update(next.size ? `${pathname}?${next}` : pathname);
  }

  function searchCity(place?: PlaceSuggestion) {
    const next = new URLSearchParams(params.toString());
    for (const key of ["continent", "country", "city", "boardCity", "boardDestination", "boardDestinationArea", "boardArea", "boardCountry", "boardLat", "boardLng", "radiusKm", "districts", "place", "lat", "lng", "bbox", "offer"]) next.delete(key);
    if (!place || place.country !== (params.get("boardCountry") ?? params.get("country"))) {
      next.delete("maxPrice");
      next.delete("budgetUnit");
      next.delete("budgetCurrency");
    }
    if (place) {
      next.set("boardCity", place.name);
      next.set("boardCountry", place.country);
      next.set("boardLat", String(place.lat));
      next.set("boardLng", String(place.lng));
      if (place.region) next.set("boardDestination", "1");
    }
    navigate(next);
  }

  return <>
    <button ref={trigger} type="button" className="explore-control flex items-center gap-2 text-left"
      onClick={event => {
        if (open || scopeLabel) return;
        // Opened by hand, because phones only show the keyboard for a focus inside the tap itself.
        event.preventDefault();
        panel.current?.showPopover();
        document.getElementById(id)?.focus({ preventScroll: true });
      }}
      popoverTarget={`${id}-location`} aria-controls={`${id}-location`} aria-expanded={open} aria-label={scopeLabel ? `${label}: ${scopeLabel}` : invitation}>
      <Icon name="pin" className="size-4 shrink-0" />
      <span className={`min-w-0 flex-1 truncate ${scopeLabel ? "text-petrol-deep" : "text-ink-muted"}`}>{scopeLabel || invitation}</span>
      <svg aria-hidden="true" viewBox="0 0 9 6" width="12" height="8" fill="currentColor" shapeRendering="crispEdges"><path d="M0 0h9v2H7v2H5v2H4V4H2V2H0z" /></svg>
    </button>
    <div ref={panel} id={`${id}-location`} popover="auto" className="explore-location-panel"
      role="group" aria-label={label} onToggle={event => setOpen(event.newState === "open")}>
    <label htmlFor={id} className="sr-only">{label}</label>
    <PlaceInput key={cityLabel} id={id} place={null} initialText={cityLabel}
      placeholder={german ? "Stadt oder Region eingeben" : "Type a city or region"} destinationSearch inlineSuggestions
      onChange={place => { if (place) searchCity(place); }}
      onClear={city ? () => searchCity() : undefined} />
    <button type="button" aria-pressed={!scopeLabel} className="explore-anywhere" onClick={() => {
      panel.current?.hidePopover();
      if (scopeLabel) searchCity();
    }}>{german ? "Überall" : "Anywhere"}</button>
    {(areas.length > 1 || (lat && lng)) && <div className="flex flex-wrap gap-1">
      {areas.length > 1 && <RetroDropdown label={german ? "Gebiet" : "Destination area"} options={areas}
        value={area} onChange={area => {
          const next = new URLSearchParams(params.toString());
          next.delete("radiusKm");
          if (area === "exact") next.delete("boardDestination");
          else next.set("boardDestination", "1");
          if (area && area !== "exact") next.set("boardDestinationArea", area);
          else next.delete("boardDestinationArea");
          const centre = destination?.locations.find(place => noticeGlobeCityKey(place.name, place.country) === area) ?? destination;
          if (centre) {
            next.set("boardLat", String(centre.lat));
            next.set("boardLng", String(centre.lng));
          }
          navigate(next);
        }} />}
      {lat && lng && <RetroDropdown label={german ? "Umkreis" : "Search radius"} value={radius}
        options={[{ value: "", label: german ? "Umkreis" : "Radius" }, ...exploreRadii.map(km => ({ value: String(km), label: `${km} km` }))]}
        onChange={value => {
          const next = new URLSearchParams(params.toString());
          if (value) {
            next.set("boardLat", lat);
            next.set("boardLng", lng);
            next.set("radiusKm", value);
          } else next.delete("radiusKm");
          navigate(next);
        }} />}
    </div>}
    </div>
  </>;
}
