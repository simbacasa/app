"use client";

import { useEffect, useId, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { usePathname, useSearchParams } from "next/navigation";
import { useExploreNavigate } from "@/components/explore/updates";
import { leaveForGlobe } from "@/components/explore/map/crossing";
import { PlaceInput } from "@/components/place-input";
import { RetroDropdown } from "@/components/retro-dropdown";
import { areaKeys, placeKeys, neighbourhoodSummary, placeChoices, type FilterDestination } from "@/lib/explore-area";
import { rememberExplorePlace } from "@/lib/explore-place";
import { noticeGlobeCityKey } from "@/lib/noticeglobe-featured";
import { noticeboardNeighbourhood, selectedDistricts } from "@/lib/noticeboard-search";
import { onlyClose } from "@/lib/outside-tap";
import type { PlaceSuggestion } from "@/lib/geo";

export function LocationFilter({ city, country, cityLabel, destination, postsAround }: {
  city: string; country?: string; cityLabel: string; destination?: FilterDestination; postsAround?: boolean;
}) {
  const update = useExploreNavigate();
  const pathname = usePathname();
  const params = useSearchParams();
  const id = useId();
  const box = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [showNeighbourhoods, setShowNeighbourhoods] = useState(false);
  // What was just tapped, so several quick taps count before the results arrive.
  const [tapped, setTapped] = useState<string[] | null>(null);
  // The place just picked, or "" once cleared, so the field changes at once and not with the results.
  const [picked, setPicked] = useState<string | null>(null);
  const pickedHere = useRef(false);
  // A place that changed elsewhere, such as with the back button, closes the field so it shows that place.
  useEffect(() => { if (!pickedHere.current) setOpen(false); }, [cityLabel]);
  useEffect(() => { pickedHere.current = false; setPicked(null); }, [params]);

  function toggle(next: boolean) {
    setOpen(next);
    setTapped(null);
    setShowNeighbourhoods(false);
  }

  useEffect(() => {
    if (!open) return;
    function outside(event: PointerEvent) {
      if (!(event.target instanceof Node) || box.current?.contains(event.target)) return;
      // An empty field has nothing open below it, but on phones the keyboard is up.
      if (event.pointerType === "touch" || box.current?.querySelector(".explore-location-panel, [data-place-menu]")) onlyClose(event, box.current);
      toggle(false);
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
  const scopeLabel = picked !== null ? picked
    : selected.length && city ? `${city} · ${neighbourhoodSummary(selected, german)}`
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
    for (const key of [...placeKeys, "offer"]) next.delete(key);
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
    if (next.toString() !== params.toString()) {
      pickedHere.current = true;
      setPicked(place?.label ?? "");
    }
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

  function clearCity() {
    const [lat, lng] = [Number(params.get("boardLat")), Number(params.get("boardLng"))];
    const toGlobe = params.get("view") === "map";
    // The map becomes the globe, as when zooming out.
    if (toGlobe && (lat || lng)) leaveForGlobe({ lat, lng });
    searchCity();
    // On phones the keyboard would hide the globe, where a place is only a tap away.
    if (toGlobe && matchMedia("(pointer: coarse)").matches) {
      toggle(false);
      input()?.blur();
      return false;
    }
    toggle(true);
  }

  const input = () => box.current?.querySelector("input");
  const hasChoices = picked === null && (neighbourhoods.length > 0 || choices.places.length > 0 || choices.distances.length > 0);

  return <div ref={box} className="explore-where relative" data-open={open || undefined}
    onKeyDown={event => {
      if (event.key === "Escape") toggle(false);
      else if (event.key === "ArrowDown" && event.target === input() && !open) toggle(true);
    }}
    onInput={event => { if (event.target === input() && !open) toggle(true); }}
    onBlur={event => { if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) toggle(false); }}>
    <div onClick={event => {
      if (open || event.target !== input()) return;
      flushSync(() => toggle(true));
      // Phones: with a place chosen, the questions below come first. Another tap brings the keyboard.
      if (scopeLabel && matchMedia("(pointer: coarse)").matches) input()?.blur();
      else input()?.select();
    }}>
      <PlaceInput id={id} place={null} initialText={cityLabel} restingText={open ? undefined : scopeLabel}
        ariaLabel={scopeLabel ? `${label}: ${scopeLabel}` : label} inputClassName="explore-control"
        placeholder={invitation} destinationSearch inlineSuggestions
        onChange={place => {
          if (!place) return;
          searchCity(place);
          // The map shows the neighbourhoods itself, so the questions wait for a tap.
          if (params.get("view") === "map") toggle(false);
          // Phones: the keyboard makes room for the questions about this place.
          if (matchMedia("(pointer: coarse)").matches) input()?.blur();
        }}
        onClear={scopeLabel ? clearCity : undefined} />
    </div>
    {open && hasChoices && <div id={`${id}-location`} className="explore-location-panel" role="group" aria-label={label}>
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
