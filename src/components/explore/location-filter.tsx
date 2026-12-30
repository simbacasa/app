"use client";

import { useEffect, useId, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { Icon } from "@/components/v3/kit";
import { usePathname, useSearchParams } from "next/navigation";
import { useExploreNavigate } from "@/components/explore/updates";
import { PlaceInput } from "@/components/place-input";
import { RetroDropdown } from "@/components/retro-dropdown";
import { areaKeys, neighbourhoodSummary, placeChoices, type FilterDestination } from "@/lib/explore-area";
import { rememberExplorePlace } from "@/lib/explore-place";
import { noticeGlobeCityKey } from "@/lib/noticeglobe-featured";
import { noticeboardNeighbourhood, selectedDistricts } from "@/lib/noticeboard-search";
import type { PlaceSuggestion } from "@/lib/geo";

export function LocationFilter({ city, country, cityLabel, destination, postsAround }: {
  city: string; country?: string; cityLabel: string; destination?: FilterDestination; postsAround?: boolean;
}) {
  const update = useExploreNavigate();
  const pathname = usePathname();
  const params = useSearchParams();
  const id = useId();
  const box = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [showNeighbourhoods, setShowNeighbourhoods] = useState(false);
  // What was just tapped, so several quick taps count before the results arrive.
  const [tapped, setTapped] = useState<string[] | null>(null);

  function toggle(next: boolean) {
    setOpen(next);
    setTapped(null);
    setShowNeighbourhoods(false);
  }

  useEffect(() => {
    if (!open) return;
    function outside(event: PointerEvent) {
      if (event.target instanceof Node && !box.current?.contains(event.target)) toggle(false);
    }
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [open]);

  const german = params.get("lang") === "de";
  const choices = placeChoices({ city, country, destination, postsAround, params: new URLSearchParams(params.toString()), de: german });
  const selected = tapped ?? selectedDistricts(params.get("districts") ?? params.get("boardArea"));
  const isSelected = (name: string) => selected.some(value => noticeboardNeighbourhood(value) === noticeboardNeighbourhood(name));
  // A link can name a neighbourhood that isn't on our list.
  const neighbourhoods = choices.neighbourhoods.length ? [...choices.neighbourhoods,
    ...selected.filter(value => !choices.neighbourhoods.some(name => noticeboardNeighbourhood(name) === noticeboardNeighbourhood(value)))] : [];

  const around = tapped === null && choices.reach === "around";
  const reachLabel = around && choices.around ? choices.around.label : choices.distances.find(option => option.value === choices.reach)?.label;
  const scopeLabel = selected.length && city ? `${city} · ${neighbourhoodSummary(selected, german)}`
    : Number(choices.reach) ? `${choices.centre} · ${choices.reach} km`
    : choices.reach && reachLabel ? reachLabel
    : choices.centre !== city ? choices.centre
    : cityLabel;
  const label = german ? "Ort" : "Location";
  const invitation = german ? "Wo? Stadt eingeben" : "Where? Type a city";
  const allNeighbourhoods = german ? "Alle Stadtteile" : "All neighbourhoods";

  function navigate(next: URLSearchParams, options?: { replace?: boolean }) {
    next.delete("n");
    next.delete("filters");
    rememberExplorePlace(next);
    update(next.size ? `${pathname}?${next}` : pathname, options);
  }

  function searchCity(place?: PlaceSuggestion) {
    const next = new URLSearchParams(params.toString());
    for (const key of ["continent", "country", "city", "boardCity", "boardCountry", "boardLat", "boardLng", "place", "lat", "lng", "bbox", "offer", ...areaKeys]) next.delete(key);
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
    setTapped(null);
    setShowNeighbourhoods(false);
    navigate(next);
  }

  /** The same place, before it is narrowed or widened. */
  function samePlace() {
    const next = new URLSearchParams(params.toString());
    for (const key of ["continent", "country", "city", "place", "lat", "lng", "bbox", ...areaKeys]) next.delete(key);
    next.set("boardCity", city);
    if (country) next.set("boardCountry", country);
    if (choices.position) {
      next.set("boardLat", choices.position.lat);
      next.set("boardLng", choices.position.lng);
    }
    return next;
  }

  function group(next: URLSearchParams, area: string) {
    next.set("boardDestination", "1");
    if (area) next.set("boardDestinationArea", area);
    return next;
  }

  function chooseNeighbourhoods(names: string[]) {
    const next = choices.surroundings ? group(samePlace(), "city") : samePlace();
    if (names.length) next.set("districts", names.join("|"));
    setTapped(names);
    navigate(next, { replace: tapped !== null });
  }

  function choosePlace(area: string) {
    const next = samePlace();
    if (area !== "exact") group(next, area);
    const centre = destination?.locations.find(place => noticeGlobeCityKey(place.name, place.country) === area) ?? destination;
    if (centre) {
      next.set("boardLat", String(centre.lat));
      next.set("boardLng", String(centre.lng));
    }
    navigate(next);
  }

  function chooseDistance(value: string) {
    const next = samePlace();
    if (choices.surroundings && (value === "around" || !value) && choices.centre === city) group(next, value ? "" : "city");
    // A town on an island, and the island itself, stay chosen.
    else if (params.get("boardDestination") === "1" && !choices.surroundings) group(next, choices.place);
    else if (choices.centre !== city) group(next, choices.place);
    if (Number(value)) next.set("radiusKm", value);
    setTapped(null);
    navigate(next, { replace: tapped !== null });
  }

  return <div ref={box} className="relative"
    onKeyDown={event => {
      if (!open || event.key !== "Escape") return;
      toggle(false);
      trigger.current?.focus({ preventScroll: true });
    }}
    onBlur={event => { if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) toggle(false); }}>
    <button ref={trigger} type="button" className="explore-control flex items-center gap-2 text-left"
      onClick={() => {
        if (open || scopeLabel) return toggle(!open);
        // Phones only show the keyboard for a focus inside the tap itself.
        flushSync(() => toggle(true));
        document.getElementById(id)?.focus({ preventScroll: true });
      }}
      aria-controls={open ? `${id}-location` : undefined} aria-expanded={open} aria-label={scopeLabel ? `${label}: ${scopeLabel}` : invitation}>
      <Icon name="pin" className="size-4 shrink-0" />
      <span className={`min-w-0 flex-1 truncate ${scopeLabel ? "text-petrol-deep" : "text-ink-muted"}`}>{scopeLabel || invitation}</span>
      <Arrow />
    </button>
    {open && <div id={`${id}-location`} className="explore-location-panel" role="group" aria-label={label}>
      <label htmlFor={id} className="sr-only">{label}</label>
      <PlaceInput key={cityLabel} id={id} place={null} initialText={cityLabel}
        placeholder={german ? "Stadt oder Region eingeben" : "Type a city or region"} destinationSearch inlineSuggestions
        onChange={place => { if (place) searchCity(place); }}
        onClear={city ? () => searchCity() : undefined} />
      {!scopeLabel && <button type="button" aria-pressed="true" className="explore-anywhere" onClick={() => toggle(false)}>
        {german ? "Überall" : "Anywhere"}
      </button>}
      {neighbourhoods.length > 0 && <div className="explore-neighbourhoods">
        <button type="button" aria-expanded={showNeighbourhoods} aria-controls={`${id}-neighbourhoods`}
          onClick={() => setShowNeighbourhoods(!showNeighbourhoods)}>
          <span className="min-w-0 flex-1 truncate">{!selected.length ? (around && choices.around?.label) || allNeighbourhoods
            : selected.length <= 2 ? selected.join(", ") : neighbourhoodSummary(selected, german)}</span>
          <Arrow />
        </button>
        <div id={`${id}-neighbourhoods`} hidden={!showNeighbourhoods} role="group" aria-label={german ? "Stadtteile" : "Neighbourhoods"}>
          <Choice active={!selected.length && !around} onClick={() => chooseNeighbourhoods([])}>{allNeighbourhoods}</Choice>
          {choices.around && <Choice active={around} onClick={() => chooseDistance("around")}>{choices.around.label}</Choice>}
          {neighbourhoods.map(name => <Choice key={name} active={isSelected(name)}
            onClick={() => chooseNeighbourhoods(isSelected(name)
              ? selected.filter(value => noticeboardNeighbourhood(value) !== noticeboardNeighbourhood(name))
              : [...selected, name])}>{name}</Choice>)}
        </div>
      </div>}
      {choices.places.length > 0 && <RetroDropdown className="w-full" label={german ? "Ort in der Region" : `Where in ${city}`}
        options={choices.places} value={choices.place} onChange={choosePlace} />}
      {choices.distances.length > 0 && <RetroDropdown className="w-full" label={german ? "Umkreis" : "Distance"}
        options={choices.distances} value={choices.reach} onChange={chooseDistance} />}
    </div>}
  </div>;
}

function Choice({ active, onClick, children }: { active: boolean; onClick: () => void; children: string }) {
  return <button type="button" aria-pressed={active} onClick={onClick}
    className={`retro-choice min-h-11 border px-2.5 text-sm ${active ? "border-petrol bg-petrol text-background" : "border-line-strong text-petrol hover:bg-petrol-tint"}`}>{children}</button>;
}

function Arrow() {
  return <svg aria-hidden="true" viewBox="0 0 9 6" width="12" height="8" fill="currentColor" shapeRendering="crispEdges"><path d="M0 0h9v2H7v2H5v2H4V4H2V2H0z" /></svg>;
}
