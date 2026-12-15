"use client";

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
          <label className="flex min-h-9 items-center gap-2 text-sm">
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
        {canAdd && <button type="button" className="v6-link min-h-9" disabled={selected.length >= 30}
          onClick={() => { onChange([...selected, custom]); setQuery(""); }}>
          {de ? `${custom} hinzufügen` : `Add ${custom}`}
        </button>}
      </div>
    </details>
  </div>;
}

export function OfferNeighbourhood({ options, value, onChange, de }: {
  options: readonly string[];
  value: string;
  onChange: (value: string) => void;
  de: boolean;
}) {
  const [custom, setCustom] = useState(Boolean(value && !options.includes(value)));
  const manual = custom || Boolean(value && !options.includes(value));
  const label = de ? "Stadtteil" : "Neighbourhood";
  return <div className="space-y-2">
    <div>
      <label className="label" htmlFor="offer-neighbourhood">{label}</label>
      <select className="field" id="offer-neighbourhood" value={manual ? "custom" : value}
        onChange={event => {
          const choice = event.target.value;
          setCustom(choice === "custom");
          onChange(choice === "custom" ? "" : choice);
        }}>
        <option value="">{de ? "Kein Stadtteil angegeben" : "No neighbourhood specified"}</option>
        {options.map(area => <option key={area}>{area}</option>)}
        <option value="custom">{de ? "Stadtteil eingeben…" : "Enter a neighbourhood…"}</option>
      </select>
    </div>
    {manual && <input className="field" aria-label={de ? "Name des Stadtteils" : "Neighbourhood name"}
      placeholder={de ? "Name des Stadtteils" : "Neighbourhood name"} maxLength={60}
      value={value} onChange={event => onChange(event.target.value)} />}
  </div>;
}
