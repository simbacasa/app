"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useId } from "react";
import { PlaceInput } from "@/components/place-input";
import { CONTINENT_NAME, countryName, type Option, type Picked } from "@/lib/explore-locations";

/**
 * Continent → country → city, each list only what has posts up, with counts.
 * Picking one clears the finer levels below it and keeps the tab.
 */
export function LocationFilter({ picked, continents, countries, cities, allLocations, scopedLocation }: {
  picked: Picked; continents: Option[]; countries: Option[]; cities: Option[]; allLocations: string; scopedLocation?: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const id = useId();
  const currentLabel = scopedLocation || picked.city || (picked.country && countryName(picked.country)) || (picked.continent && CONTINENT_NAME[picked.continent]) || "";
  const german = params.get("lang") === "de";

  const go = (level: "continent" | "country" | "city", value: string) => {
    const next = new URLSearchParams(params.toString());
    const order = ["continent", "country", "city"] as const;
    for (const l of order.slice(order.indexOf(level))) next.delete(l);
    if (value) next.set(level, value);
    if (level !== "continent" && picked.continent) next.set("continent", picked.continent);
    if (level === "city" && picked.country) next.set("country", picked.country);
    next.delete("n");
    next.delete("boardCity");
    next.delete("boardArea");
    next.delete("boardCountry");
    next.delete("districts");
    next.delete("filters");
    router.push(`${pathname}?${next}`, { scroll: false });
  };

  function searchCity(city: string, country?: string) {
    const next = new URLSearchParams(params.toString());
    for (const key of ["continent", "country", "city", "boardCity", "boardArea", "boardCountry", "districts", "filters", "place", "lat", "lng", "bbox", "mine", "offer", "n"]) next.delete(key);
    if (city) next.set("boardCity", city);
    if (country) {
      next.set("boardCountry", country);
      next.set("country", country);
    }
    router.push(next.size ? `${pathname}?${next}` : pathname, { scroll: false });
  }

  const select = (level: "continent" | "country" | "city", label: string, any: string, options: Option[], value: string | null) => (
    <label className="min-w-[9.5rem] flex-1 sm:flex-none">
      <span className="sr-only">{label}</span>
      <select className="field w-full text-sm sm:w-auto sm:min-w-[11rem]" value={level === "continent" && scopedLocation ? "scope" : value ?? ""} onChange={(e) => go(level, e.target.value)}>
        {level === "continent" && scopedLocation && <option value="scope" disabled>{scopedLocation}</option>}
        <option value="">{any}</option>
        {options.map((o) => <option key={o.value} value={o.value}>{o.label} ({o.count})</option>)}
      </select>
    </label>
  );

  return (
    <div className="min-w-0 flex-1 md:flex-none">
      <div className="relative md:hidden">
        <label htmlFor={id} className="sr-only">{german ? "Ort" : "Location"}</label>
        <div className="min-w-0 flex-1">
          <PlaceInput key={currentLabel} id={id} place={null} initialText={currentLabel}
            placeholder={allLocations} inputClassName={`field min-h-11 w-full text-sm ${currentLabel ? "pr-11" : ""}`}
            onChange={(place) => { if (place) searchCity(place.name, place.country); }}
            onSubmitText={searchCity} />
        </div>
        {currentLabel && (
          <button type="button" className="absolute inset-y-0 right-0 inline-grid min-h-11 w-11 place-items-center text-xl leading-none text-petrol hover:bg-petrol-tint focus-visible:outline focus-visible:outline-offset-[-3px]"
            aria-label={german ? "Ort zurücksetzen" : "Clear location"} onClick={() => searchCity("")}>×</button>
        )}
      </div>
      <div className="hidden flex-wrap gap-2 md:flex">
      {select("continent", "Continent", allLocations, continents, picked.continent)}
      {countries.length > 0 && select("country", "Country", "All countries", countries, picked.country)}
      {cities.length > 0 && select("city", "City", "All cities", cities, picked.city)}
      </div>
    </div>
  );
}
