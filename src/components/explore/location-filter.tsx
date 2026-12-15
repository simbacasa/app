"use client";

import { useId } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { PlaceInput } from "@/components/place-input";

export function LocationFilter({ city, cityLabel }: {
  city: string;
  cityLabel: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const id = useId();
  const german = params.get("lang") === "de";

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

  return (
    <div className="grid min-w-0 gap-2 md:flex md:flex-wrap">
      <div className="min-w-0 md:w-48 lg:w-56">
        <label htmlFor={id} className="sr-only">{german ? "Stadt" : "City"}</label>
        <PlaceInput key={cityLabel} id={id} place={null} initialText={cityLabel}
          placeholder={german ? "Stadt eingeben…" : "Enter a city..."}
          onChange={place => { if (place) searchCity(place.name, place.country); }}
          onClear={city ? () => searchCity("") : undefined} />
      </div>
    </div>
  );
}
