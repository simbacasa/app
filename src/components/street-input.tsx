"use client";

import dynamic from "next/dynamic";
import { useEffect, useMemo, useRef, useState } from "react";
import { Icon } from "@/components/v3/kit";
import { words } from "@/lib/geo";
import { sameArea, STREET_AREA_RADIUS_M, typedNumber, type StreetArea, type StreetSuggestion } from "@/lib/street-suggestions";
import dropdownStyles from "./retro-dropdown.module.css";

// Only loaded once there's a circle to show.
const ListingsMap = dynamic(() => import("./listings-map").then(m => m.ListingsMap), {
  ssr: false, loading: () => <div className="size-full bg-paper" />,
});
const noPins: never[] = [];

type City = { name: string; country: string; lat: number; lng: number; neighbourhood?: string };

async function lookUp(city: City, question: object, signal?: AbortSignal) {
  const response = await fetch("/api/streets", {
    method: "POST", headers: { "Content-Type": "application/json" }, signal,
    body: JSON.stringify({ in: { city: city.name, country: city.country, lat: city.lat, lng: city.lng, neighbourhood: city.neighbourhood }, ...question }),
  });
  if (!response.ok) throw new Error("Street lookup failed");
  return response.json();
}

/**
 * An optional street, so the map can show the right part of a neighbourhood. The form only ever
 * holds the circle around it: the street is never part of the post, its draft or what's saved.
 */
export function StreetInput({ city, area, onChange, neighbourhood, onNeighbourhood, hasNeighbourhoods }: {
  city: City;
  area: StreetArea | null;
  onChange: (area: StreetArea | null) => void;
  neighbourhood: string;
  onNeighbourhood: (name: string) => void;
  /** We know this city's neighbourhoods, so its streets lead to one. */
  hasNeighbourhoods: boolean;
}) {
  const [text, setText] = useState("");
  const [query, setQuery] = useState("");
  const [suggestions, setSuggestions] = useState<StreetSuggestion[]>([]);
  const [open, setOpen] = useState(false);
  const [highlighted, setHighlighted] = useState(0);
  const [status, setStatus] = useState<"searching" | "failed" | "not-found" | null>(null);
  const [picked, setPicked] = useState<StreetSuggestion | null>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const numberRequest = useRef<AbortController | null>(null);
  const numberTyped = useRef<string | null>(null);
  /** The neighbourhood the street filled in. The house number knows better, the host knows best. */
  const filledIn = useRef("");
  const current = useRef(neighbourhood);
  useEffect(() => { current.current = neighbourhood; }, [neighbourhood]);
  function fillIn(names: string[]) {
    if (names.length !== 1 || (current.current && current.current !== filledIn.current)) return;
    filledIn.current = current.current = names[0];
    onNeighbourhood(names[0]);
  }
  const publicArea = useMemo(() => area && { ...area, neighbourhood: true, radiusM: STREET_AREA_RADIUS_M }, [area]);

  const { name: cityName, country, lat, lng } = city;
  useEffect(() => {
    if (query.length < 3) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setStatus("searching");
      try {
        const { streets } = await lookUp({ name: cityName, country, lat, lng, neighbourhood }, { query }, controller.signal) as { streets: StreetSuggestion[] };
        if (controller.signal.aborted) return;
        setSuggestions(streets);
        setHighlighted(0);
        setOpen(streets.length > 0);
        setStatus(streets.length ? null : "not-found");
      } catch {
        if (controller.signal.aborted) return;
        setSuggestions([]);
        setOpen(false);
        setStatus("failed");
      }
    }, 250);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [query, cityName, country, lat, lng, neighbourhood]);

  useEffect(() => {
    const onDown = (event: MouseEvent) => {
      if (!boxRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => { document.removeEventListener("mousedown", onDown); numberRequest.current?.abort(); };
  }, []);

  function edit(value: string) {
    const next = value.trim();
    setText(value);
    setPicked(null);
    numberRequest.current?.abort();
    if (area) onChange(null);
    if (next === query) return;
    setQuery(next);
    setStatus(null);
    // What still fits stays on screen while the next lookup runs.
    const fitting = suggestions.filter(street => next && words(street.name).startsWith(words(next)));
    setSuggestions(fitting);
    setHighlighted(0);
    setOpen(fitting.length > 0);
  }

  function choose(street: StreetSuggestion) {
    const typed = typedNumber(text, street.name);
    setOpen(false);
    setQuery("");
    setStatus(null);
    setText(street.name);
    setPicked(street);
    onChange(street.area);
    fillIn(street.neighbourhoods);
    numberTyped.current = typed;
    if (typed) void findNumber(street, typed);
  }

  /** A street through several neighbourhoods: the circle moves to the part in the host's own. */
  async function settle(street: StreetSuggestion, name: string) {
    onNeighbourhood(name);
    numberRequest.current?.abort();
    const controller = numberRequest.current = new AbortController();
    try {
      const { streets } = await lookUp({ ...city, neighbourhood: name }, { query: street.name }, controller.signal) as { streets: StreetSuggestion[] };
      const part = streets.find(found => found.name === street.name && found.neighbourhoods.includes(name));
      if (!part || controller.signal.aborted) return;
      setPicked(part);
      onChange(part.area);
      if (numberTyped.current) void findNumber(part, numberTyped.current);
    } catch {
      // The circle stays on the part we had.
    }
  }

  /** A number typed with the street brings the circle closer. Without one, or if it isn't known, the street is enough. */
  async function findNumber(street: StreetSuggestion, number: string) {
    const controller = numberRequest.current = new AbortController();
    try {
      const { area: found, neighbourhoods } = await lookUp(city, {
        street: { name: street.name, lat: street.lat, lng: street.lng, places: street.places }, number,
      }, controller.signal) as { area: StreetArea | null; neighbourhoods: string[] };
      if (found && !controller.signal.aborted && !sameArea(found, street.area)) onChange(found);
      if (!controller.signal.aborted && neighbourhoods.length === 1) {
        setPicked({ ...street, neighbourhoods });
        fillIn(neighbourhoods);
      }
    } catch {
      // The street's own circle stays.
    }
  }

  function clear() {
    edit("");
    boxRef.current?.querySelector("input")?.focus();
  }

  const saved = area && !picked && !text;
  const elsewhere = picked && neighbourhood && picked.neighbourhoods.length > 0 && !picked.neighbourhoods.includes(neighbourhood)
    ? picked.neighbourhoods[0] : null;

  return <div className="space-y-3">
    {saved ? <p className="label mb-0">Street</p> : <div ref={boxRef} className="relative">
      <label className="label" htmlFor="offer-street">Street <span className="font-normal text-ink-faint">(optional)</span></label>
      <div className="relative">
        <Icon name="pin" className="pointer-events-none absolute left-3 top-3.5 size-4 text-petrol" />
        <input id="offer-street" className={`field w-full !pl-9 ${text ? "!pr-11" : ""}`} value={text} maxLength={100}
          autoComplete="off" placeholder="Start typing your street…" aria-describedby="offer-street-hint"
          role="combobox" aria-autocomplete="list" aria-expanded={open} aria-controls={open ? "offer-street-suggestions" : undefined}
          aria-activedescendant={open ? `offer-street-${highlighted}` : undefined}
          onChange={event => edit(event.target.value)}
          onFocus={() => { if (!picked && suggestions.length) setOpen(true); }}
          onBlur={() => setOpen(false)}
          onKeyDown={event => {
            if (event.key === "Enter") {
              event.preventDefault();
              if (open && suggestions[highlighted]) choose(suggestions[highlighted]);
            } else if (event.key === "Escape" && open) {
              event.preventDefault();
              event.stopPropagation();
              setOpen(false);
            } else if (open && (event.key === "ArrowDown" || event.key === "ArrowUp")) {
              event.preventDefault();
              setHighlighted(index => (index + (event.key === "ArrowDown" ? 1 : -1) + suggestions.length) % suggestions.length);
            }
          }} />
        {text && <button type="button" aria-label="Clear street" onClick={clear}
          className="absolute right-0 top-0 grid min-h-11 w-11 place-items-center text-xl text-petrol hover:bg-petrol-tint">×</button>}
      </div>
      {open && <div className={`${dropdownStyles.menu} ${dropdownStyles.reading} absolute z-40 mt-1 w-full`}>
        <ul id="offer-street-suggestions" role="listbox" className="max-h-56 overflow-auto overscroll-contain">
          {suggestions.map((street, index) => <li key={`${street.name},${street.detail},${index}`} role="presentation">
            <button type="button" id={`offer-street-${index}`} role="option" aria-selected={index === highlighted} tabIndex={-1}
              onMouseDown={event => event.preventDefault()} onClick={() => choose(street)}>
              <span className="min-w-0 text-left">{street.name}<span className="block text-xs text-ink-muted">{street.detail}</span></span>
            </button>
          </li>)}
        </ul>
        {/* Geoapify's free plan and OpenStreetMap's licence both ask for this. */}
        <p className="border-t border-petrol/20 px-2.5 py-1 text-xs text-ink-muted">
          <a href="https://www.geoapify.com/" target="_blank" rel="noopener noreferrer" className="underline">Powered by Geoapify</a>
          {" · "}
          <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer" className="underline">© OpenStreetMap</a>
        </p>
      </div>}
      <p id="offer-street-hint" className="mt-1 text-xs text-ink-muted">{hasNeighbourhoods ? "Finds your neighbourhood and the right part of the map." : "Puts your home in the right part of town on the map."} Your street is never shown or saved.</p>
      <div role="status" className="text-sm text-ink-muted">
        {status === "searching" && !open && <p className="mt-1">Looking for streets…</p>}
        {status === "failed" && <p className="mt-1">Street suggestions are taking a break. You can carry on without one.</p>}
        {status === "not-found" && <p className="mt-1">We couldn’t find that street in {cityName}. Check the spelling or leave it empty.</p>}
      </div>
    </div>}

    {picked && !neighbourhood && picked.neighbourhoods.length > 1 && <div role="group" aria-labelledby="offer-street-areas"
      className="border border-petrol bg-petrol-tint px-3 py-2 text-sm">
      <p id="offer-street-areas">This street runs through more than one neighbourhood. Which one is yours?</p>
      <div className="mt-2 flex flex-wrap gap-2">
        {picked.neighbourhoods.map(name => <button key={name} type="button" className="btn btn-secondary min-h-11"
          onClick={() => void settle(picked, name)}>{name}</button>)}
      </div>
    </div>}

    {elsewhere && <p className="border border-petrol bg-petrol-tint px-3 py-2 text-sm">
      This street looks like it’s in {elsewhere}, not {neighbourhood}.{" "}
      <button type="button" className="v6-link min-h-9" onClick={() => onNeighbourhood(elsewhere)}>Change to {elsewhere}</button>
    </p>}

    {publicArea && <div>
      <div className="h-52"><ListingsMap pins={noPins} publicArea={publicArea} className="size-full" /></div>
      <p className="mt-1 text-xs text-ink-muted">This is what others see: roughly where you are, never the exact spot.</p>
      {saved && <button type="button" className="v6-link action-text min-h-11 text-sm" onClick={() => onChange(null)}>Change or remove the street</button>}
    </div>}
  </div>;
}
