"use client";

import { useId } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { PlaceInput } from "@/components/place-input";

export function LocationFilter({ city, cityLabel, neighbourhoods, selected }: {
  city: string;
  cityLabel: string;
  neighbourhoods: readonly string[];
  selected: string[];
}) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const id = useId();
  const german = params.get("lang") === "de";
  const all = german ? "Alle Stadtteile" : "All neighbourhoods";

  function navigate(next: URLSearchParams) {
    next.delete("n");
    next.delete("filters");
    router.push(next.size ? `${pathname}?${next}` : pathname, { scroll: false });
  }

  function searchCity(name: string, country?: string) {
    const next = new URLSearchParams(params.toString());
    for (const key of ["continent", "country", "city", "boardCity", "boardArea", "boardCountry", "districts", "place", "lat", "lng", "bbox", "mine", "offer"]) next.delete(key);
    if (!name || country !== (params.get("boardCountry") ?? params.get("country"))) {
      next.delete("maxPrice");
      next.delete("budgetUnit");
    }
    if (name) next.set("boardCity", name);
    if (country) next.set("boardCountry", country);
    navigate(next);
  }

  function filterNeighbourhoods(values: string[]) {
    const next = new URLSearchParams(params.toString());
    next.delete("boardArea");
    if (values.length) next.set("districts", values.join("|"));
    else next.delete("districts");
    navigate(next);
  }

  const summary = selected.length === 0 ? all : selected.length === 1 ? selected[0]
    : german ? `${selected.length} Stadtteile ausgewählt` : `${selected.length} neighbourhoods selected`;

  const names = selected.join(", ");
  const showNamesOnDesktop = selected.length > 1 && names.length <= 23;

  return (
    <div className="grid min-w-0 gap-2 md:flex md:flex-wrap">
      <div className="min-w-0 md:w-48 lg:w-56">
        <label htmlFor={id} className="sr-only">{german ? "Stadt" : "City"}</label>
        <PlaceInput key={cityLabel} id={id} place={null} initialText={cityLabel}
          placeholder={german ? "Stadt eingeben…" : "Enter a city..."}
          onChange={place => { if (place) searchCity(place.name, place.country); }}
          onClear={city ? () => searchCity("") : undefined} />
      </div>
      {city && neighbourhoods.length > 0 && (
        <details className="relative min-w-0 md:w-48 lg:w-56"
          onKeyDown={event => {
            if (event.key === "Escape" && event.currentTarget.open) {
              event.currentTarget.open = false;
              event.currentTarget.querySelector("summary")?.focus();
              event.stopPropagation();
            }
          }}>
          <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 border border-petrol bg-background px-3 text-sm text-petrol [&::-webkit-details-marker]:hidden">
            <span className="min-w-0 break-words">
              <span className={showNamesOnDesktop ? "md:hidden" : undefined}>{summary}</span>
              {showNamesOnDesktop && <span className="hidden md:inline">{names}</span>}
            </span>
            <span aria-hidden="true">▾</span>
          </summary>
          <div className="absolute inset-x-0 top-full z-30 mt-1 max-h-60 overflow-y-auto overscroll-contain border border-petrol bg-background shadow-[2px_2px_0_var(--color-line-strong)]">
            <fieldset>
              <legend className="sr-only">{german ? "Stadtteile" : "Neighbourhoods"}</legend>
              <label className="flex min-h-11 items-center gap-2 px-3 text-sm hover:bg-petrol-tint">
                <input type="checkbox" checked={!selected.length} onChange={() => filterNeighbourhoods([])} />{all}
              </label>
              {neighbourhoods.map(area => (
                <label key={area} className="flex min-h-11 items-center gap-2 px-3 text-sm hover:bg-petrol-tint">
                  <input type="checkbox" checked={selected.includes(area)}
                    onChange={event => filterNeighbourhoods(event.currentTarget.checked ? [...selected, area] : selected.filter(item => item !== area))} />
                  {area}
                </label>
              ))}
            </fieldset>
          </div>
        </details>
      )}
    </div>
  );
}
