"use client";

import { useRef } from "react";
import { SearchFilter } from "@/components/v6/search-filter";
import { AccordionSummary } from "@/components/v6/accordion-summary";

import { amenityLabels, type HomeAmenity, type PropertyDetails } from "@/lib/property-details";

import { filterableAmenities } from "@/lib/explore-filters";

export function PropertyDetailsFields({ details, onChange, shared, legacy }: {
  details: PropertyDetails;
  onChange: (details: PropertyDetails) => void;
  shared: boolean;
  legacy: boolean;
}) {
  const previousFurnishing = useRef<Exclude<PropertyDetails["furnishing"], "Furnished">>(null);

  function setAmenity(amenity: HomeAmenity, state: boolean | null) {
    const amenities = details.amenities.filter(item => item !== amenity);
    onChange({
      ...details,
      amenities: state === true ? [...amenities, amenity] : amenities,
      featureFlags: { ...details.featureFlags, [amenity]: state },
    });
  }

  return (
    <details>
      <AccordionSummary count={details.amenities.length + Number(details.furnishing === "Furnished")}>What you’ll find here.</AccordionSummary>
      <div className="mt-2 grid gap-3 sm:grid-cols-2">
        {legacy && <>
        <label>
          <span className="label">Size (m²)</span>
          <input className="field" type="number" min="0.1" max="10000" step="any" value={details.sizeSqm ?? ""}
            onChange={(event) => onChange({ ...details, sizeSqm: event.target.valueAsNumber || null })} />
        </label>
        <label>
          <span className="label">Bedrooms</span>
          <input className="field" type="number" min="0" max="100" step="1" value={details.bedrooms ?? ""}
            onChange={(event) => onChange({ ...details, bedrooms: event.target.value === "" ? null : event.target.valueAsNumber })} />
        </label>
        </>}
        {legacy && <>
        <label>
          <span className="label">Smoking</span>
          <select className="field" value={details.smoking ?? ""}
            onChange={(event) => onChange({ ...details, smoking: (event.target.value || null) as PropertyDetails["smoking"] })}>
            <option value="">Unspecified</option>
            <option>Allowed</option><option>Not allowed</option><option>Ask me</option>
          </select>
        </label>
        <label>
          <span className="label">Floor</span>
          <input className="field" maxLength={40} value={details.floor ?? ""}
            onChange={(event) => onChange({ ...details, floor: event.target.value || null })} />
        </label>
        {shared && <label className="sm:col-span-2">
          <span className="label">Who else lives here?</span>
          <textarea className="field" rows={3} maxLength={500} value={details.sharedLiving ?? ""}
            onChange={(event) => onChange({ ...details, sharedLiving: event.target.value || null })} />
        </label>}
        </>}
      </div>
      <fieldset className="mt-3">
        <legend className="sr-only">What you’ll find here.</legend>
        <p className="text-sm text-ink-muted">Select everything your home offers.</p>
        <div className="mt-2 grid grid-cols-2 gap-2">
          <SearchFilter label="Furnished" checked={details.furnishing === "Furnished"} onChange={checked => {
            if (checked && details.furnishing !== "Furnished") previousFurnishing.current = details.furnishing;
            onChange({ ...details, furnishing: checked ? "Furnished" : previousFurnishing.current });
          }} />
          {filterableAmenities.map(amenity => (
            <SearchFilter key={amenity} label={amenityLabels[amenity]}
              checked={details.featureFlags?.[amenity] ?? details.amenities.includes(amenity)}
              onChange={checked => setAmenity(amenity, checked ? true : null)} />
          ))}
          {legacy && (Object.keys(amenityLabels) as (keyof typeof amenityLabels)[])
            .filter(amenity => !filterableAmenities.some(key => key === amenity)).map((amenity) => (
              <label key={amenity} className="flex min-h-11 items-center gap-2 text-sm">
                <input type="checkbox" checked={details.amenities.includes(amenity)} onChange={(event) => onChange({
                  ...details,
                  amenities: event.target.checked ? [...details.amenities, amenity] : details.amenities.filter((item) => item !== amenity),
                })} />
                {amenityLabels[amenity]}
              </label>
            ))}
        </div>
      </fieldset>
      <details className="mt-3">
        <AccordionSummary>Furnishing and unavailable features</AccordionSummary>
        <div className="mt-2 space-y-3">
          <label className="block">
            <span className="label">Furnishing</span>
            <select className="field" value={details.furnishing ?? ""}
              onChange={event => {
                const furnishing = (event.target.value || null) as PropertyDetails["furnishing"];
                if (furnishing !== "Furnished") previousFurnishing.current = furnishing;
                onChange({ ...details, furnishing });
              }}>
              <option value="">Unspecified</option>
              <option>Furnished</option><option>Partly furnished</option><option>Unfurnished</option>
            </select>
          </label>
          <fieldset>
            <legend className="text-sm font-medium">Confirm features your home does not offer</legend>
            <div className="mt-2 grid grid-cols-2 gap-2">
              {filterableAmenities.map(amenity => (
                <SearchFilter key={amenity} label={amenityLabels[amenity]}
                  checked={details.featureFlags?.[amenity] === false}
                  onChange={checked => setAmenity(amenity, checked ? false : null)} />
              ))}
            </div>
          </fieldset>
        </div>
      </details>
    </details>
  );
}
