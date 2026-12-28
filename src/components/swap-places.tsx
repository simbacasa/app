"use client";

import { useEffect, useRef, useState } from "react";
import { PlaceInput } from "./place-input";
import { joinSwapPlaces, splitSwapPlaces } from "@/lib/swap-places";

/** One or more places to swap to. Suggestions help, but any text counts, also before it's added to the list. */
export function SwapPlaces({ id, value, onChange, de }: {
  id: string; value: string; onChange: (value: string) => void; de: boolean;
}) {
  const [places, setPlaces] = useState(() => splitSwapPlaces(value));
  const [text, setText] = useState("");
  const [round, setRound] = useState(0);
  const refocus = useRef(false);
  const typed = text.trim();

  useEffect(() => {
    if (refocus.current) document.getElementById(id)?.focus();
    refocus.current = false;
  }, [id, round]);

  function update(next: string[], pending = "") {
    setPlaces(next);
    setText(pending);
    onChange(joinSwapPlaces([...next, pending.trim()].filter(Boolean)));
  }

  function add(place: string) {
    if (!place) return;
    const known = places.some(other => other.toLowerCase() === place.toLowerCase());
    update(known ? places : [...places, place]);
    // A fresh, empty field for the next place.
    setRound(round + 1);
  }

  return <div className="space-y-2">
    {places.length > 0 && <ul className="flex flex-wrap gap-2">
      {places.map(place => <li key={place} className="flex min-w-0 max-w-full items-center border border-petrol bg-petrol-tint pl-3 text-sm text-petrol">
        <span className="min-w-0 [overflow-wrap:anywhere]">{place}</span>
        <button type="button" aria-label={de ? `${place} entfernen` : `Remove ${place}`} className="grid min-h-11 w-11 shrink-0 place-items-center text-xl"
          onClick={() => update(places.filter(other => other !== place), text)}>×</button>
      </li>)}
    </ul>}
    <PlaceInput key={round} id={id} place={null} destinationSearch freeText required={!places.length}
      placeholder={places.length ? (de ? "Weiteren Ort hinzufügen" : "Add another place") : de ? "Stadt oder Region" : "City or area"}
      onTextChange={value => update(places, value)}
      onChange={place => { if (place) add(place.label); }}
      onSubmitText={value => { refocus.current = Boolean(value); add(value); }} />
    {typed && <button type="button" className="v6-link min-h-9 max-w-full text-left [overflow-wrap:anywhere]" onClick={() => add(typed)}>
      {de ? `${typed} hinzufügen` : `Add ${typed}`}
    </button>}
  </div>;
}
