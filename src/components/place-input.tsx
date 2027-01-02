"use client";

import { useEffect, useRef, useState } from "react";
import dropdownStyles from "./retro-dropdown.module.css";
import { Icon } from "@/components/v3/kit";
import { addPlaces, loadPopularPlaces, popularMatches, startingWith, type PopularCity } from "@/lib/city-suggestions";
import type { PlaceSuggestion } from "@/lib/geo";

/**
 * A city, picked from suggestions, anywhere in the world. Typing after
 * picking clears the pick, so the name and its location never drift apart.
 */
export function PlaceInput({
  id, restingText, ariaLabel, place, onChange, initialText, inlineSuggestions, destinationSearch, freeText, onTextChange, onEdit, onSubmitText, onClear, inputClassName = "field", required = false, localPlaces, placeholder = "Any city, e.g. Lisbon",
}: {
  id: string;
  initialText?: string;
  /** Shown while nobody is choosing a place. Anything typed but not picked is dropped then. */
  restingText?: string;
  ariaLabel?: string;
  inlineSuggestions?: boolean;
  destinationSearch?: boolean;
  /** Suggestions only help here: any text counts, so nothing is picked or reported as missing by itself. */
  freeText?: boolean;
  onTextChange?: (text: string) => void;
  onEdit?: () => void;
  /** False leaves the field alone, so that a phone's keyboard stays down. */
  onClear?: () => void | false;
  onSubmitText?: (text: string) => void;
  inputClassName?: string;
  place: PlaceSuggestion | null;
  onChange: (place: PlaceSuggestion | null) => void;
  required?: boolean;
  localPlaces?: readonly PlaceSuggestion[];
  placeholder?: string;
}) {
  const [text, setText] = useState(place?.label ?? initialText ?? "");
  const [suggestions, setSuggestions] = useState<PlaceSuggestion[]>([]);
  const [open, setOpen] = useState(false);
  const [lookupFailed, setLookupFailed] = useState(false);
  const [notFound, setNotFound] = useState(false);
  const [searching, setSearching] = useState(false);
  const [popularCities, setPopularCities] = useState<readonly PopularCity[]>([]);
  const [keyboardChoice, setKeyboardChoice] = useState<PlaceSuggestion | null>(null);
  // Keep the keyboard choice with the same place when results arrive in a new order.
  const choiceIndex = keyboardChoice ? suggestions.findIndex(candidate =>
    candidate.label === keyboardChoice.label && candidate.lat === keyboardChoice.lat && candidate.lng === keyboardChoice.lng) : -1;
  const highlighted = suggestions.length && !freeText ? Math.max(0, choiceIndex) : choiceIndex;
  const boxRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState("");
  const request = useRef<AbortController | null>(null);

  // Only edits initiate requests. A prefilled or confirmed city should stay closed.
  useEffect(() => {
    if (query.length < 2) return;
    if (localPlaces) {
      const typed = query.toLowerCase(), starts = ({ label }: PlaceSuggestion) => Number(label.toLowerCase().startsWith(typed));
      const matches = localPlaces.filter(candidate => candidate.label.toLowerCase().includes(typed)).sort((a, b) => starts(b) - starts(a));
      setSuggestions(matches);
      setOpen(matches.length > 0);
      return;
    }
    const popular = popularMatches(popularCities, query);
    if (popular.length) {
      setSuggestions(current => addPlaces(popular, current));
      setOpen(true);
    }
    const controller = new AbortController();
    request.current = controller;
    const timer = setTimeout(async () => {
      if (controller.signal.aborted) return;
      setSearching(true);
      try {
        // One spelling for "Berlin" and "berlin", so both find the same cached answer.
        const response = await fetch(`/api/places?q=${encodeURIComponent(query.toLowerCase())}${destinationSearch ? "&scope=destinations" : ""}`, { signal: controller.signal });
        if (!response.ok) throw new Error("City lookup failed");
        const body = (await response.json()) as { places?: PlaceSuggestion[] };
        if (controller.signal.aborted) return;
        const places = addPlaces(popular, freeText ? startingWith(body.places ?? [], query) : body.places ?? []);
        setLookupFailed(false);
        setSuggestions(places);
        setOpen(places.length > 0);
        setNotFound(places.length === 0 && !destinationSearch && !freeText);
      } catch {
        if (!controller.signal.aborted && !popular.length) {
          setSuggestions([]);
          setOpen(false);
          setLookupFailed(!freeText);
        }
      } finally {
        if (!controller.signal.aborted) setSearching(false);
      }
    }, popular.length ? 400 : 250);
    return () => {
      setSearching(false);
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, localPlaces, popularCities, destinationSearch, freeText]);

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) {
        request.current?.abort();
        setQuery("");
        setOpen(false);
        setLookupFailed(false);
        setKeyboardChoice(null);
      }
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, []);

  // A list opened near the lower edge, or behind a phone's keyboard, would stay out of sight.
  useEffect(() => {
    if (!open) return;
    const body = boxRef.current?.closest(inlineSuggestions ? "[data-dialog-body], #app-scroll" : "[data-dialog-body]");
    const menu = menuRef.current;
    if (!body || !menu) return;
    const frame = body.getBoundingClientRect();
    const view = window.visualViewport;
    const bottom = Math.min(frame.bottom, view ? view.offsetTop + view.height : innerHeight);
    const hidden = menu.getBoundingClientRect().bottom - bottom;
    const room = boxRef.current!.getBoundingClientRect().top - frame.top;
    if (hidden > 0) body.scrollBy({ top: Math.min(hidden, room) });
  }, [open, suggestions, inlineSuggestions]);

  useEffect(() => {
    if (restingText !== undefined) setText(initialText ?? "");
  }, [restingText, initialText]);

  function closeSuggestions() {
    request.current?.abort();
    setQuery("");
    setOpen(false);
    setLookupFailed(false);
    setSuggestions([]);
    setKeyboardChoice(null);
  }

  function choose(p: PlaceSuggestion) {
    closeSuggestions();
    setNotFound(false);
    setText(p.label);
    onTextChange?.("");
    onChange(p);
  }

  const clear = onClear ?? (place ? () => onChange(null) : undefined);

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Enter" && onSubmitText && (!open || highlighted < 0)) {
      e.preventDefault();
      closeSuggestions();
      onSubmitText(text.trim());
      return;
    }
    if (e.key === "Escape") {
      closeSuggestions();
      return;
    }
    if (e.key === "Enter" && open) e.preventDefault();
    if (e.key === "Tab") closeSuggestions();
    if (!open || suggestions.length === 0) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setKeyboardChoice(suggestions[(highlighted + 1) % suggestions.length]);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setKeyboardChoice(suggestions[(Math.max(0, highlighted) + suggestions.length - 1) % suggestions.length]);
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (highlighted < 0) closeSuggestions();
      else choose(suggestions[highlighted]);
    }
  }

  return (
    <div ref={boxRef} data-validation-picker className="relative">
      <Icon name="pin" className="pointer-events-none absolute left-3 top-3.5 size-4 text-petrol" />
      <input suppressHydrationWarning
        id={id}
        required={required}
        maxLength={freeText ? 120 : 80}
        className={`${inputClassName} w-full !pl-9 ${clear ? "!pr-11" : ""}`}
        value={restingText ?? text}
        aria-label={ariaLabel}
        autoComplete="off"
        placeholder={placeholder}
        onChange={(e) => {
          const value = e.target.value;
          const nextQuery = value.trim();
          if (nextQuery !== query) {
            request.current?.abort();
            setQuery(nextQuery);
            setLookupFailed(false);
            setNotFound(false);
            // What still fits stays on screen while the next lookup runs.
            const fitting = localPlaces ? [] : startingWith(suggestions, nextQuery);
            setSuggestions(fitting);
            setOpen(fitting.length > 0);
            setKeyboardChoice(null);
          }
          setText(value);
          onTextChange?.(value);
          onEdit?.();
          if (place) onChange(null);
        }}
        onFocus={() => {
          if (!localPlaces && !popularCities.length) {
            loadPopularPlaces(destinationSearch).then(setPopularCities, () => {});
          }
          if (text.trim() && suggestions.length > 0) setOpen(true);
        }}
        onKeyDown={onKeyDown}
        role="combobox"
        aria-controls={open ? `${id}-suggestions` : undefined}
        aria-activedescendant={open && highlighted >= 0 ? `${id}-place-${highlighted}` : undefined}
        aria-autocomplete="list"
        aria-expanded={open}
      />
      {clear && <button type="button" aria-label="Clear city" onClick={() => {
        closeSuggestions();
        setText("");
        setNotFound(false);
        onTextChange?.("");
        if (clear() !== false) boxRef.current?.querySelector("input")?.focus();
      }} className="absolute right-0 top-0 grid min-h-11 w-11 place-items-center text-xl text-petrol hover:bg-petrol-tint">×</button>}
      {searching && !open && !freeText && <p role="status" className="mt-1 text-sm text-ink-muted">Looking for cities…</p>}
      {lookupFailed && <p role="status" className="mt-1 text-sm text-ink-muted">City suggestions are temporarily unavailable. Please try again.</p>}
      {notFound && !place && <p role="status" className="mt-1 text-sm text-ink-muted">We couldn’t find that city. Check the spelling or try a bigger city nearby.</p>}
      {open && suggestions.length > 0 && (
        <div ref={menuRef} data-place-menu className={`${dropdownStyles.menu} ${inlineSuggestions ? "" : "absolute z-40"} mt-1 w-full`}>
        <ul id={`${id}-suggestions`} className="max-h-56 overflow-auto overscroll-contain" role="listbox">
          {suggestions.map((s, i) => (
            <li key={`${s.label},${i}`} role="presentation">
              <button
                type="button"
                onMouseDown={event => event.preventDefault()}
                onClick={() => choose(s)}
                id={`${id}-place-${i}`}
                tabIndex={-1}
                role="option"
                aria-selected={i === highlighted}

              >
                {s.label}
              </button>
            </li>
          ))}
        </ul>
        {/* Geoapify's free plan and OpenStreetMap's licence both ask for this. */}
        {!localPlaces && <p className="border-t border-petrol/20 px-2.5 py-1 font-sans text-xs text-ink-muted">
          <a href="https://www.geoapify.com/" target="_blank" rel="noopener noreferrer" className="underline">Powered by Geoapify</a>
          {" · "}
          <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer" className="underline">© OpenStreetMap</a>
        </p>}
        </div>
      )}
    </div>
  );
}

/** A picked place in a search link, and back. */
export function placeToParams(p: PlaceSuggestion, q: URLSearchParams) {
  q.set("place", p.label);
  q.set("city", p.name);
  q.set("country", p.country);
  q.set("lat", p.lat.toFixed(5));
  q.set("lng", p.lng.toFixed(5));
  q.set("bbox", [p.bbox.south, p.bbox.west, p.bbox.north, p.bbox.east].map((n) => n.toFixed(4)).join(","));
}

export function placeFromParams(params: URLSearchParams): PlaceSuggestion | null {
  const label = params.get("place");
  const name = params.get("city");
  const country = params.get("country");
  const lat = Number(params.get("lat"));
  const lng = Number(params.get("lng"));
  const b = (params.get("bbox") ?? "").split(",").map(Number);
  if (!label || !name || !country || !Number.isFinite(lat) || !Number.isFinite(lng) || b.length !== 4 || b.some((n) => !Number.isFinite(n))) {
    return null;
  }
  return { label, name, country, lat, lng, bbox: { south: b[0], west: b[1], north: b[2], east: b[3] } };
}
