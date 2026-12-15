"use client";

import { useId, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { PlaceInput } from "@/components/place-input";

export function NoticeboardLocationForm({ section, selected, label, locale }: {
  section: string;
  selected: string;
  label: string;
  locale: "en" | "de";
}) {
  const router = useRouter();
  const current = useSearchParams();
  const id = useId();
  const [pending, startTransition] = useTransition();
  const de = locale === "de";

  function update(city?: string, country?: string) {
    const params = new URLSearchParams({ location: city ? `city:${city}` : "all" });
    if (country) params.set("locationCountry", country);
    if (de) params.set("lang", locale);
    for (const key of ["palette", "homepage", "lettering", "noticeboard"]) {
      const value = current.get(key);
      if (value) params.set(key, value);
    }
    startTransition(() => router.push(`/?${params}#${section}`));
  }

  return (
    <div aria-busy={pending} className="min-w-0">
      <label htmlFor={id} className="sr-only">{label}</label>
      <PlaceInput key={selected} id={id} place={null} initialText={selected} inputClassName="field h-11 !rounded-none !border-petrol !bg-paper"
        placeholder={de ? "Stadt eingeben…" : "Enter a city..."}
        onChange={place => { if (place) update(place.name, place.country); }}
        onClear={selected ? () => update() : undefined} />
      <span role="status" className="sr-only">{pending ? (de ? "Inserate werden geladen…" : "Updating listings…") : ""}</span>
    </div>
  );
}
