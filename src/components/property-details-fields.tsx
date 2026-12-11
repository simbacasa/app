"use client";

import { amenityLabels, type PropertyDetails } from "@/lib/property-details";

import { filterableAmenities } from "@/lib/explore-filters";

export function PropertyDetailsFields({ details, onChange, shared, legacy }: {
  details: PropertyDetails;
  onChange: (details: PropertyDetails) => void;
  shared: boolean;
  legacy: boolean;
}) {
  return (
    <details className="border-t border-line pt-3">
      <summary className="v6-link cursor-pointer py-3">Home features</summary>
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
        <label>
          <span className="label">Furnishing</span>
          <select className="field" value={details.furnishing ?? ""}
            onChange={(event) => onChange({ ...details, furnishing: (event.target.value || null) as PropertyDetails["furnishing"] })}>
            <option value="">Unspecified</option>
            <option>Furnished</option><option>Partly furnished</option><option>Unfurnished</option>
          </select>
        </label>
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
      <fieldset className="mt-4">
        <legend className="font-semibold">What you’ll find here.</legend>
        <div className="mt-2 grid grid-cols-2 gap-2">
          {filterableAmenities.map((amenity) => {
            const value = details.featureFlags?.[amenity] ?? (details.amenities.includes(amenity) ? true : null);
            return <label key={amenity}>
              <span className="label">{amenityLabels[amenity]}</span>
              <select className="field" value={value === null ? "" : String(value)} onChange={(event) => {
                const state = event.target.value === "" ? null : event.target.value === "true";
                const amenities = details.amenities.filter((item) => item !== amenity);
                onChange({ ...details, amenities: state === true ? [...amenities, amenity] : amenities,
                  featureFlags: { ...details.featureFlags, [amenity]: state } });
              }}>
                <option value="">Unspecified</option>
                <option value="true">Yes</option>
                <option value="false">No</option>
              </select>
            </label>;
          })}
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
    </details>
  );
}
