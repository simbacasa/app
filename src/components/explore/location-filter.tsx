"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import type { Option, Picked } from "@/lib/explore-locations";

/**
 * Continent → country → city, each list only what has posts up, with counts.
 * Picking one clears the finer levels below it and keeps the tab.
 */
export function LocationFilter({ picked, continents, countries, cities, allLocations }: {
  picked: Picked; continents: Option[]; countries: Option[]; cities: Option[]; allLocations: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();

  const go = (level: "continent" | "country" | "city", value: string) => {
    const next = new URLSearchParams(params.toString());
    const order = ["continent", "country", "city"] as const;
    for (const l of order.slice(order.indexOf(level))) next.delete(l);
    if (value) next.set(level, value);
    if (level !== "continent" && picked.continent) next.set("continent", picked.continent);
    if (level === "city" && picked.country) next.set("country", picked.country);
    next.delete("n");
    router.push(`${pathname}?${next}`, { scroll: false });
  };

  const select = (level: "continent" | "country" | "city", label: string, any: string, options: Option[], value: string | null) => (
    <label className="min-w-[9.5rem] flex-1 sm:flex-none">
      <span className="sr-only">{label}</span>
      <select className="field w-full text-sm sm:w-auto sm:min-w-[11rem]" value={value ?? ""} onChange={(e) => go(level, e.target.value)}>
        <option value="">{any}</option>
        {options.map((o) => <option key={o.value} value={o.value}>{o.label} ({o.count})</option>)}
      </select>
    </label>
  );

  return (
    <div className="flex flex-wrap gap-2">
      {select("continent", "Continent", allLocations, continents, picked.continent)}
      {countries.length > 0 && select("country", "Country", "All countries", countries, picked.country)}
      {cities.length > 0 && select("city", "City", "All cities", cities, picked.city)}
    </div>
  );
}
