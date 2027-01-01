"use client";

import type { ReactNode } from "react";
import { ChoiceButtons } from "./choice-buttons";
import { SearchFilter } from "@/components/v6/search-filter";
import { AccordionSummary } from "@/components/v6/accordion-summary";

import { amenityLabels, careChoices, furnishingOptions, homeCare, type PropertyDetails } from "@/lib/property-details";

import { filterableAmenities } from "@/lib/explore-filters";

export function PropertyDetailsFields({ details, onChange, legacy, moreAnswers, children }: {
  details: PropertyDetails;
  onChange: (details: PropertyDetails) => void;
  legacy: boolean;
  /** How many of the questions in children are answered. */
  moreAnswers: number;
  children: ReactNode;
}) {
  function setAmenity(amenity: PropertyDetails["amenities"][number], offered: boolean) {
    const others = details.amenities.filter(item => item !== amenity);
    // The ticked list is the whole answer, so older per-feature answers go.
    onChange({ ...details, amenities: offered ? [...others, amenity] : others, featureFlags: undefined });
  }

  return (
    <details>
      <AccordionSummary count={details.amenities.length + (details.care?.length ?? 0) + Number(Boolean(details.furnishing)) + moreAnswers}>Home details</AccordionSummary>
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
          <span className="label">Floor</span>
          <input className="field" maxLength={40} value={details.floor ?? ""}
            onChange={(event) => onChange({ ...details, floor: event.target.value || null })} />
        </label>
        </>}
      </div>
      <fieldset className="mt-3">
        <legend className="label">Is it furnished?</legend>
        <ChoiceButtons label="Is it furnished?" value={details.furnishing}
          options={furnishingOptions.map(option => ({ value: option, label: option }))}
          onChange={option => onChange({ ...details, furnishing: details.furnishing === option ? null : option })} />
      </fieldset>
      <fieldset className="mt-4">
        <legend className="label">What does your home offer?</legend>
        <div className="grid grid-cols-2 gap-2">
          {filterableAmenities.map(amenity => (
            <SearchFilter key={amenity} label={amenityLabels[amenity]} checked={details.amenities.includes(amenity)}
              onChange={checked => setAmenity(amenity, checked)} />
          ))}
          {legacy && (Object.keys(amenityLabels) as (keyof typeof amenityLabels)[])
            .filter(amenity => !filterableAmenities.some(key => key === amenity)).map((amenity) => (
              <label key={amenity} className="flex min-h-11 items-center gap-2 text-sm">
                <input type="checkbox" checked={details.amenities.includes(amenity)}
                  onChange={(event) => setAmenity(amenity, event.target.checked)} />
                {amenityLabels[amenity]}
              </label>
            ))}
        </div>
      </fieldset>
      <fieldset className="mt-4">
        <legend className="label">Anything to look after?</legend>
        <div className="grid grid-cols-2 gap-2">
          {homeCare.map(key => (
            <SearchFilter key={key} label={careChoices[key]} checked={Boolean(details.care?.includes(key))}
              onChange={checked => onChange({ ...details, care: homeCare.filter(item => item === key ? checked : details.care?.includes(item)),
                ...(key === "pet" && !checked ? { animal: undefined } : {}) })} />
          ))}
        </div>
        {details.care?.includes("pet") && <label className="mt-3 block">
          <span className="label">Which animal?</span>
          <input className="field" maxLength={40} placeholder="Two rabbits" value={details.animal ?? ""}
            onChange={event => onChange({ ...details, animal: event.target.value || undefined })} />
        </label>}
      </fieldset>
      {children}
    </details>
  );
}
