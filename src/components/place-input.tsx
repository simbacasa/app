"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/v3/kit";
import type { PlaceSuggestion } from "@/lib/geo";

/**
 * A city, picked from suggestions, anywhere in the world. Typing after
 * picking clears the pick, so the name and its location never drift apart.
 */
export function PlaceInput({
  id, place, onChange, initialText, initialSuggestions, inlineSuggestions, onEdit, onSubmitText, onClear, inputClassName = "field", required = false, localPlaces, placeholder = "Any city, e.g. Lisbon",
}: {
  id: string;
  initialText?: string;
  inlineSuggestions?: boolean;
  initialSuggestions?: readonly PlaceSuggestion[];
  onEdit?: () => void;
  onClear?: () => void;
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
  const [highlighted, setHighlighted] = useState(-1);
  const boxRef = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState("");
  const request = useRef<AbortController | null>(null);

  // Only edits initiate requests. A prefilled or confirmed city should stay closed.
  useEffect(() => {
    if (query.length < 2) return;
    if (localPlaces) {
      const matches = localPlaces.filter(candidate => candidate.label.toLowerCase().includes(query.toLowerCase()));
      setSuggestions(matches);
      setOpen(matches.length > 0);
      setHighlighted(-1);
      return;
    }
    const knownPlaces = initialSuggestions?.filter(candidate =>
      candidate.label.toLowerCase().includes(query.toLowerCase())) ?? [];
    if (knownPlaces.length) {
      setSuggestions(knownPlaces);
      setOpen(true);
      setHighlighted(-1);
    }
    const controller = new AbortController();
    request.current = controller;
    const timer = setTimeout(async () => {
      if (controller.signal.aborted) return;
      try {
        const response = await fetch(`/api/places?q=${encodeURIComponent(query)}`, { signal: controller.signal });
        const body = (await response.json()) as { places?: PlaceSuggestion[] };
        if (controller.signal.aborted) return;
        const places = body.places?.length ? body.places : knownPlaces;
        setSuggestions(places);
        setOpen(places.length > 0);
        setHighlighted(-1);
      } catch {
        if (!controller.signal.aborted && !knownPlaces.length) setSuggestions([]);
      }
    }, 400);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, localPlaces, initialSuggestions]);

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) {
        request.current?.abort();
        setQuery("");
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, []);

  function closeSuggestions() {
    request.current?.abort();
    setQuery("");
    setOpen(false);
    setSuggestions([]);
  }

  function choose(p: PlaceSuggestion) {
    closeSuggestions();
    setText(p.label);
    onChange(p);
  }

  const clear = onClear ?? (place ? () => onChange(null) : undefined);

  function showInitialSuggestions() {
    if (!initialSuggestions?.length) return;
    setSuggestions([...initialSuggestions]);
    setHighlighted(-1);
    setOpen(true);
  }

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === "ArrowDown" && !open && !text.trim() && initialSuggestions?.length) {
      e.preventDefault();
      showInitialSuggestions();
      setHighlighted(0);
      return;
    }
    if (e.key === "Enter" && onSubmitText && (!open || (highlighted < 0 && suggestions.length !== 1))) {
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
      setHighlighted((h) => (h + 1) % suggestions.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setHighlighted((h) => h <= 0 ? suggestions.length - 1 : h - 1);
    } else if (e.key === "Enter" && (highlighted >= 0 || suggestions.length === 1)) {
      e.preventDefault();
      choose(suggestions[Math.max(0, highlighted)]);
    }
  }

  return (
    <div ref={boxRef} data-validation-picker className="relative">
      <Icon name="pin" className="pointer-events-none absolute left-3 top-3.5 size-4 text-petrol" />
      <input suppressHydrationWarning
        id={id}
        required={required}
        maxLength={80}
        className={`${inputClassName} w-full !pl-9 ${clear ? "!pr-11" : ""}`}
        value={text}
        autoComplete="off"
        placeholder={placeholder}
        onChange={(e) => {
          const value = e.target.value;
          const nextQuery = value.trim();
          if (nextQuery !== query) {
            request.current?.abort();
            setQuery(nextQuery);
            setSuggestions([]);
            setOpen(false);
          }
          if (!nextQuery) showInitialSuggestions();
          setText(value);
          onEdit?.();
          if (place) onChange(null);
        }}
        onFocus={() => { if (!text.trim()) showInitialSuggestions(); else if (suggestions.length > 0) setOpen(true); }}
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
        clear();
        boxRef.current?.querySelector("input")?.focus();
      }} className="absolute right-0 top-0 grid min-h-11 w-11 place-items-center text-xl text-petrol hover:bg-petrol-tint">×</button>}
      {open && suggestions.length > 0 && (
        <ul id={`${id}-suggestions`} className={`${inlineSuggestions ? "" : "absolute z-40"} mt-1 max-h-56 w-full overflow-y-auto overscroll-contain border border-petrol bg-background shadow-[2px_2px_0_var(--color-line-strong)]`}
            role="listbox">
          {suggestions.map((s, i) => (
            <li key={`${s.label},${i}`} role="presentation">
              <button
                type="button"
                onMouseDown={event => event.preventDefault()}
                onClick={() => choose(s)}
                onMouseEnter={() => setHighlighted(i)}
                id={`${id}-place-${i}`}
                tabIndex={-1}
                role="option"
                aria-selected={i === highlighted}
                className={`w-full text-left px-3 py-3 text-sm ${
                  i === highlighted ? "bg-petrol-tint text-petrol" : "hover:bg-petrol-tint"
                }`}
              >
                {s.label}
              </button>
            </li>
          ))}
        </ul>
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
