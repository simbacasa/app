"use client";

import { RetroDropdown } from "@/components/retro-dropdown";

import { useId, useState } from "react";
import { normaliseNeighbourhoods } from "@/lib/areas";

export function PreferredNeighbourhoods({ options, selected, onChange, de }: {
  options: readonly string[];
  selected: string[];
  onChange: (selection: string[]) => void;
  de: boolean;
}) {
  const id = useId();
  const [query, setQuery] = useState("");
  const all = de ? "Alle Stadtteile" : "All neighbourhoods";
  const label = de ? "Bevorzugte Stadtteile" : "Preferred neighbourhoods";
  const visible = normaliseNeighbourhoods([...options, ...selected], options).filter(name =>
    name.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()));
  const custom = normaliseNeighbourhoods([query], options)[0];
  const canAdd = custom && ![...options, ...selected].some(name => name.toLowerCase() === custom.toLowerCase());

  return <div>
    <p id={id} className="label">{label}</p>
    <details className="border border-petrol bg-paper">
      <summary aria-labelledby={`${id} ${id}-value`} className="retro-accordion-summary min-w-0 cursor-pointer items-center justify-between gap-2 px-3">
        <span id={`${id}-value`} className="min-w-0 break-words">
          {selected.length === 0 ? all : selected.length <= 2 ? selected.join(", ")
            : de ? `${selected.length} Stadtteile ausgewählt` : `${selected.length} neighbourhoods selected`}
        </span>
        <span aria-hidden="true">▾</span>
      </summary>
      <div className="space-y-2 border-t border-line px-3 py-2">
        <input aria-label={de ? "Stadtteil suchen oder eingeben" : "Find or enter a neighbourhood"}
          placeholder={de ? "Stadtteil suchen oder eingeben…" : "Find or enter a neighbourhood…"}
          className="field" value={query} maxLength={60} onChange={event => setQuery(event.target.value)}
          onKeyDown={event => { if (event.key === "Enter") event.preventDefault(); }} />
        <div className="max-h-48 overflow-y-auto overscroll-contain">
          <label className="flex min-h-9 items-center gap-2 px-1 text-sm">
            <input type="checkbox" checked={!selected.length} onChange={() => onChange([])} />{all}
          </label>
          {visible.map(name => <label key={name}
            className="flex min-h-9 items-center gap-2 px-1 text-sm has-checked:bg-petrol-tint">
            <input type="checkbox" checked={selected.includes(name)}
              disabled={selected.length >= 30 && !selected.includes(name)}
              onChange={() => onChange(selected.includes(name) ? selected.filter(value => value !== name) : [...selected, name])} />
            {name}
          </label>)}
        </div>
        {canAdd && <button type="button" className="v6-link action-text min-h-9" disabled={selected.length >= 30}
          onClick={() => { onChange([...selected, custom]); setQuery(""); }}>
          {de ? `${custom} hinzufügen` : `Add ${custom}`}
        </button>}
      </div>
    </details>
  </div>;
}

/** A home in a part of the city we have no name for. Nothing is saved, as if the city had no neighbourhoods. */
export const otherNeighbourhood = "other";

export function OfferNeighbourhood({ options, value, onChange, de }: {
  options: readonly string[];
  value: string;
  onChange: (value: string) => void;
  de: boolean;
}) {
  const label = de ? "Stadtteil" : "Neighbourhood";
  return <div>
    <label className="label" htmlFor="offer-neighbourhood">{label}</label>
    <RetroDropdown id="offer-neighbourhood" className="flex w-full" label={label} value={value}
      onChange={onChange} options={[
        { value: "", label: de ? "Wähle deinen Stadtteil" : "Choose your neighbourhood" },
        ...options.map(area => ({ value: area, label: area })),
        { value: otherNeighbourhood, label: de ? "Meiner ist nicht dabei" : "Mine isn’t on the list" },
      ]} />
  </div>;
}
