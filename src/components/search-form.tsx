"use client";

import { RetroDropdown } from "@/components/retro-dropdown";

import { homeTypeCopy } from "@/lib/home-type-copy";

import { orderDateInputs } from "@/lib/dates";
import { StayDateCalendar } from "./date-range-calendar";
import { SearchFilter } from "@/components/v6/search-filter";
import { AccordionSummary } from "@/components/v6/accordion-summary";
import { RetroError } from "@/components/v6/retro-error";
import { useSearchParams } from "next/navigation";
import { useExploreNavigate } from "@/components/explore/updates";
import { noticeboardNeighbourhood, selectedDistricts } from "@/lib/noticeboard-search";
import { exploreHref } from "@/lib/explore-href";
import { useState, useMemo, useId } from "react";
import { fromDayNumber, todayInBerlin, toDayNumber } from "@/lib/dates";
import { areasFor, hasAnmeldung } from "@/lib/areas";
import { currencyFor, currencySymbol } from "@/lib/currency";
import { isPricePeriod, suggestBudgetPeriod, type PricePeriod } from "@/lib/pricing";
import type { PlaceSuggestion } from "@/lib/geo";
import { additionalFilterKeys, filterableAmenities, homeTypes, readAmenities, readHomeTypes, type Amenity, type HomeType } from "@/lib/explore-filters";
import { amenityLabels } from "@/lib/property-details";
import { PlaceInput, placeFromParams, placeToParams } from "./place-input";

/**
 * The seeker's own dates, exactly. No flexibility controls here on purpose:
 * people know when they need a place. Flexibility is the host's to offer, and
 * near-miss results below the exact ones are where it surfaces.
 */
export function SearchForm({ compact = false, canFilterSwaps = false, onSearch, mode, onQuery, scopedCountry, initialCity, formId, phone, locationInToolbar = false }: {
  compact?: boolean; canFilterSwaps?: boolean; onSearch?: () => void;
  /** Defaults to the page: People on Explore → People looking, homes elsewhere. "share" is Share a home's quick start. */
  mode?: "homes" | "people" | "share" | "publish-search";
  /** Instead of opening the results, hand the checked query over (the pop-ups). */
  onQuery?: (q: URLSearchParams) => void;
  scopedCountry?: string;
  initialCity?: string;
  formId?: string;
  /** What Explore shows beside its filters on computers and in here on phones. */
  phone?: { swaps: boolean; sort?: "newest" | "fit" };
  locationInToolbar?: boolean;
}) {
  const navigate = useExploreNavigate();
  const params = useSearchParams();
  // Find someone to host reads the same fields from a host's side.
  const kind = mode ?? (params.get("tab") === "people" ? "people" : "homes");
  // Share a home asks the same things from a host's side.
  const people = kind === "share" || kind === "people";
  const publishing = kind === "share" || kind === "publish-search";
  const filters = !people && !publishing;
  const id = useId();

  const today = useMemo(() => fromDayNumber(todayInBerlin()), []);
  const [place, setPlace] = useState<PlaceSuggestion | null>(() => placeFromParams(new URLSearchParams(params.toString())));
  const [scopedCity, setScopedCity] = useState(() => initialCity ?? params.get("boardCity") ?? params.get("city"));
  const [districts, setDistricts] = useState(() => selectedDistricts(params.get("districts") ?? params.get("boardArea")));
  const [showDistricts, setShowDistricts] = useState(districts.length > 0);
  const city = place?.name ?? scopedCity;
  const country = place?.country ?? (scopedCity ? scopedCountry ?? params.get("country") : null);
  const districtOptions = city && country && !publishing
    ? [...new Map([...areasFor(city, country), ...districts].map((district) => [noticeboardNeighbourhood(district), district])).values()]
    : [];
  const german = params.get("lang") === "de";
  const [checkIn, setCheckIn] = useState(params.get("checkIn") ?? "");
  const [checkOut, setCheckOut] = useState(params.get("checkOut") ?? "");

  function editDates(start: string, end: string) {
    const [first, last] = orderDateInputs(start, end);
    setCheckIn(first);
    setCheckOut(last);
  }

  const [guests, setGuests] = useState(params.get("guests") ?? (locationInToolbar ? "" : "1"));
  const [maxPrice, setMaxPrice] = useState(params.get("maxPrice") ?? "");
  // Old links without a unit meant a nightly budget.
  const [budgetUnit, setBudgetUnit] = useState<PricePeriod | "total" | null>(() => {
    const u = params.get("budgetUnit");
    return isPricePeriod(u) || u === "total" ? u : params.get("maxPrice") ? "night" : null;
  });
  const [roomType, setRoomType] = useState(params.get("roomType") ?? "");
  const [types, setTypes] = useState(() => readHomeTypes(params.get("roomType")));
  const [amenities, setAmenities] = useState(() => readAmenities(params.get("amenities")));
  const [furnished, setFurnished] = useState(params.get("furnished") === "1");
  const [smokeFree, setSmokeFree] = useState(params.get("smokeFree") === "1");
  const [utilities, setUtilities] = useState(params.get("utilities") === "1");
  const [flintaOnly, setFlintaOnly] = useState(params.get("flintaOnly") === "1");
  const [anmeldung, setAnmeldung] = useState(params.get("anmeldung") === "1");
  const [swapOnly, setSwapOnly] = useState((canFilterSwaps || Boolean(phone?.swaps)) && params.get("swap") === "1");
  const [sort, setSort] = useState(phone?.sort);
  const [pets, setPets] = useState(params.get("pets") === "1");
  // Secondary filters start folded away everywhere; open only if one is on.
  const activeFilters =
    [flintaOnly, anmeldung && hasAnmeldung(country), pets, canFilterSwaps && swapOnly, furnished, utilities, smokeFree, amenities.length > 0]
      .filter(Boolean).length;
  const [showFilters, setShowFilters] = useState(activeFilters > 0);

  const nights =
    checkIn && checkOut
      ? (() => {
          try { return Math.abs(toDayNumber(checkOut) - toDayNumber(checkIn)); } catch { return 0; }
        })()
      : 0;

  const invalid = Boolean(checkIn && checkOut && nights < 1);
  // Until someone picks a unit, the dates suggest one: a month-long stay is
  // usually budgeted per month, a short one per night.
  const unit = budgetUnit === "total" && (people || nights === 0)
    ? suggestBudgetPeriod(nights) : budgetUnit ?? suggestBudgetPeriod(nights);
  const missingCurrency = Boolean(maxPrice && !country);

  const savedOpenSearch = locationInToolbar && Boolean(params.get("mine") && checkIn && !checkOut);

  function resetFilters() {
    const next = new URLSearchParams(params.toString());
    for (const key of [...additionalFilterKeys, "budgetCurrency", "filters", "n", "mine", "offer", "sort"]) next.delete(key);
    if (params.get("mine")) {
      for (const key of ["checkIn", "checkOut", "bbox", "place", "lat", "lng", "city"]) next.delete(key);
      if (scopedCity) next.set("boardCity", scopedCity);
      if (country) next.set("boardCountry", country);
    }
    navigate(exploreHref(people ? "people" : "homes", next));
    onSearch?.();
  }

  function clearLocation() {
    if (city) setMaxPrice("");
    setPlace(null);
    setScopedCity(null);
    setDistricts([]);
    setShowDistricts(false);
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    // A date range is optional, but a single endpoint is incomplete.
    if (invalid || (!locationInToolbar && missingCurrency) || (!savedOpenSearch && !checkIn !== !checkOut)) return;

    const q = new URLSearchParams();
    if (locationInToolbar) {
      for (const key of ["boardCity", "boardCountry", "boardDestination", "boardDestinationArea", "boardLat", "boardLng", "radiusKm", "city", "country", "place", "lat", "lng", "bbox", "mine", "sort", "view", "when", "length", "lengthUnit", "moveIn", "earliest", "latest", "maxPrice", "budgetUnit", "budgetCurrency", "swap"]) {
        const value = params.get(key);
        if (value) q.set(key, value);
      }
      if (phone?.swaps) {
        if (swapOnly) q.set("swap", "1");
        else q.delete("swap");
      }
      if (sort && sort !== phone?.sort) q.set("sort", sort);
    } else if (place) {
      placeToParams(place, q);
      if (!publishing) {
        q.set("boardCity", place.name);
        q.set("boardCountry", place.country);
      }
    } else if (scopedCity) {
      q.set("boardCity", scopedCity);
      if (country) {
        q.set("country", country);
        q.set("boardCountry", country);
      }
    }
    if (!publishing && city && districts.length) q.set("districts", districts.join("|"));
    const lang = params.get("lang");
    if (lang) q.set("lang", lang);
    const [start, end] = orderDateInputs(checkIn, checkOut);
    if (start) q.set("checkIn", start);
    if (end) q.set("checkOut", end);
    if (guests) q.set("guests", guests);
    // Prices are in local currencies, so a budget needs a city to be in one.
    if (!locationInToolbar && maxPrice && (place || (scopedCity && country))) { q.set("maxPrice", maxPrice); q.set("budgetUnit", unit); }
    if (publishing && roomType) q.set("roomType", roomType);
    if (!publishing && types.length) q.set("roomType", types.join("|"));
    if (filters && furnished) q.set("furnished", "1");
    if (filters && smokeFree) q.set("smokeFree", "1");
    if (filters && utilities) q.set("utilities", "1");
    if (filters && amenities.length) q.set("amenities", amenities.join("|"));
    if (flintaOnly) q.set("flintaOnly", "1");
    if (anmeldung && hasAnmeldung(country)) q.set("anmeldung", "1");
    if (pets) q.set("pets", "1");
    if (!filters) {
      // Filters below describe a home, not a person: they stay on Places.
      for (const k of ["flintaOnly", "anmeldung", "pets"]) q.delete(k);
    } else if (canFilterSwaps && swapOnly) q.set("swap", "1");
    if (onQuery) onQuery(q);
    else navigate(exploreHref(people ? "people" : "homes", q));
    onSearch?.();
  }

  const neighbourhoodPicker = districtOptions.length > 0 && (
            <div className="mt-1">
              <button type="button" className="v6-link inline-flex min-h-11 items-center gap-1.5 text-sm"
                aria-expanded={showDistricts} aria-controls={`districts-${id}`} onClick={() => setShowDistricts(!showDistricts)}>
                <span aria-hidden="true">{showDistricts ? "▾" : "▸"}</span>
                {german ? "Stadtteile" : "Neighbourhoods"}{districts.length > 0 && ` (${districts.length})`}
              </button>
              <div id={`districts-${id}`} hidden={!showDistricts}>
                <p className="mb-2 text-xs text-ink-muted">
                  {german ? "Wähle einen oder mehrere Stadtteile aus. Ohne Auswahl suchst du in der ganzen Stadt."
                    : "Choose any neighbourhoods you like, or leave them all open."}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {districtOptions.map((district) => {
                    const active = districts.some((value) => noticeboardNeighbourhood(value) === noticeboardNeighbourhood(district));
                    return (
                      <button key={district} type="button" aria-pressed={active}
                        className={`retro-choice min-h-11 border px-2.5 text-sm ${active ? "border-petrol bg-petrol text-background" : "border-line-strong text-petrol hover:bg-petrol-tint"}`}
                        onClick={() => setDistricts(active
                          ? districts.filter((value) => noticeboardNeighbourhood(value) !== noticeboardNeighbourhood(district))
                          : [...districts, district])}>
                        {district}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          );

  return (
    <form id={formId} onSubmit={submit} onReset={event => { if (locationInToolbar) { event.preventDefault(); resetFilters(); } }} suppressHydrationWarning className={`v3-search ${compact ? "p-4 lg:p-5" : "p-4 sm:p-6"}`}>
      {!locationInToolbar && <>
      {/* The essentials, always visible. On a wide screen with `compact`
          (the results page) they sit in one row with the button. */}
      <div className={compact
        ? "grid gap-3 grid-cols-2 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_minmax(0,1fr)_5.5rem_auto] lg:items-end"
        : "grid gap-3 grid-cols-2"}>
        {!locationInToolbar && <div className={compact ? "col-span-2 lg:col-span-1" : "col-span-2"}>
          <label className="label" htmlFor={`place-${id}`}>Where</label>
          <PlaceInput id={`place-${id}`} place={place} initialText={scopedCity ?? undefined}
            onEdit={clearLocation} onClear={city ? clearLocation : undefined}
            onChange={setPlace} placeholder={publishing ? "Your city or area" : "Any city, or leave empty"} />
          {neighbourhoodPicker}
        </div>}
        <div>
          <label className="label" htmlFor={`checkIn-${id}`}>{people ? "Free from" : publishing ? "Move in" : "Check in"}</label>
          <input suppressHydrationWarning id={`checkIn-${id}`} type="date" max="9999-12-31" className="field" required={Boolean(checkOut)} min={today}
                 value={checkIn} onBlur={(event) => editDates(event.currentTarget.value, checkOut)} onInput={(e) => setCheckIn(e.currentTarget.value)} />
        </div>
        <div>
          <label className="label" htmlFor={`checkOut-${id}`}>{people ? "Free until" : publishing ? "Move out" : "Check out"}</label>
          <input suppressHydrationWarning id={`checkOut-${id}`} type="date" max="9999-12-31" className="field" required={Boolean(checkIn)} min={today}
                 value={checkOut} onBlur={(event) => editDates(checkIn, event.currentTarget.value)} onInput={(e) => setCheckOut(e.currentTarget.value)} />
        </div>
        {compact && (
          <button type="submit" disabled={invalid}
                  className="hidden lg:inline-flex btn btn-primary !min-h-12 px-6">
            Search
          </button>
        )}
      </div>


      <StayDateCalendar today={today} checkIn={checkIn} checkOut={checkOut}
        locale={german ? "de" : "en"}
        onSelect={(start, end) => { setCheckIn(start); setCheckOut(end); }} />

      <div className="mt-2 text-xs" aria-live="polite">
          {invalid ? (
            <RetroError title="Check your dates">Check-out needs to be after check-in.</RetroError>
          ) : nights > 0 ? (
            <span className="text-[0.8125rem] text-ink-muted">
              {nights} {nights === 1 ? "night" : "nights"}
            </span>
          ) : null}
      </div>

      </>}

      {phone && (phone.swaps || phone.sort) && <div className="space-y-4 md:hidden">
        {phone.sort && <fieldset>
          <legend className="mb-1 font-medium">{german ? "Sortieren nach" : "Sort by"}</legend>
          <div className="grid grid-cols-2 gap-2">
            {(["newest", "fit"] as const).map(value => <SearchFilter key={value} radioName={`sort-${id}`} checked={sort === value} onChange={() => setSort(value)}
              label={value === "newest" ? (german ? "Neueste" : "Newest") : (german ? "Beste Treffer" : "Best match")} />)}
          </div>
        </fieldset>}
        {phone.swaps && <SearchFilter checked={swapOnly} onChange={setSwapOnly} label={german ? "Nur Wohnungstausch" : "Home swaps only"} />}
      </div>}

      {/* Budget and type of home: two of the first things people decide. */}
      {(!locationInToolbar || people) && <fieldset className={locationInToolbar ? "mt-3" : "mt-3 grid gap-3 sm:grid-cols-[minmax(0,1fr)_6rem]"}>
        {!locationInToolbar && <legend className="font-medium">Budget &amp; people</legend>}
        {!locationInToolbar && <div className="min-w-0">
          <label className="label" htmlFor={`maxPrice-${id}`}>
            {people ? "Your price" : "Budget"}{country ? ` (${currencySymbol(currencyFor(country))})` : ""}
          </label>
          <input suppressHydrationWarning id={`maxPrice-${id}`} type="number" min={0} inputMode="numeric"
                 className="field" placeholder="Any" disabled={!country} aria-describedby={country ? undefined : `budget-hint-${id}`}
                 value={maxPrice} onChange={(e) => setMaxPrice(e.target.value)} />
          <div role="group" aria-label={people ? "Price unit" : "Budget unit"} className="mt-2 grid grid-cols-3 gap-1">
            {([
              ["night", "Per night"], ["week", "Per week"], ["month", "Per month"],
              ...(!people && nights > 0 ? [["total", "Total stay"]] as const : []),
            ] as const).map(([value, label]) => (
              <button key={value} type="button" aria-pressed={unit === value}
                className={`btn btn-secondary retro-compact-control w-full min-w-0 !px-1 ${value === "total" ? "col-span-full" : ""}`}
                onClick={() => setBudgetUnit(value)}>{label}</button>
            ))}
          </div>
          {people && country && <p className="mt-1 text-xs text-ink-muted">Compare your rate with each member’s budget.</p>}
          {!people && country && nights === 0 && <p className="mt-1 text-xs text-ink-muted">Without dates, the budget checks advertised rates in this unit.</p>}
          {!country && <p id={`budget-hint-${id}`} className={`mt-1 text-[0.8125rem] ${maxPrice ? "font-medium text-ink" : "text-ink-muted"}`}>{people ? "Choose a city to set a price." : "Choose a city to set a budget."}</p>}
        </div>}
        {locationInToolbar ? <div className="flex flex-wrap items-center justify-between gap-2">
          <label className="text-sm font-medium" htmlFor={`guests-${id}`}>{german ? "Anzahl der Personen" : "Number of people"}</label>
          <RetroDropdown id={`guests-${id}`} label={german ? "Anzahl der Personen" : "Number of people"}
            value={guests} onChange={setGuests} options={[
              { value: "", label: german ? "Beliebig" : "Any" },
              ...Array.from({ length: 20 }, (_, index) => ({ value: String(index + 1), label: String(index + 1) })),
            ]} />
        </div> : <div>
          <label className="label" htmlFor={`guests-${id}`}>{people ? "Room for" : "People"}</label>
          <input id={`guests-${id}`} type="number" min={1} max={20} className="field" value={guests} onChange={(e) => setGuests(e.target.value)} />
        </div>}
      </fieldset>}
        {publishing ? <div className="mt-3">
          <label className="label" htmlFor={`roomType-${id}`}>{homeTypeCopy[german ? "de" : "en"].label}</label>
          <RetroDropdown id={`roomType-${id}`} label={homeTypeCopy[german ? "de" : "en"].label} className="flex w-full"
            value={roomType} onChange={setRoomType} options={[
              { value: "", label: german ? "Beliebig" : "Any" },
              { value: "whole_flat", label: homeTypeCopy[german ? "de" : "en"].options.whole_flat },
              { value: "shared", label: homeTypeCopy[german ? "de" : "en"].options.shared },
            ]} />
        </div> : <fieldset className="mt-4 border-t border-line pt-2">
          <legend className="font-medium">{homeTypeCopy[german ? "de" : "en"].label}</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {(Object.keys(homeTypes) as HomeType[]).map(type => (
              <SearchFilter key={type} label={homeTypeCopy[german ? "de" : "en"].options[type]} checked={types.includes(type)}
                onChange={checked => setTypes(values => checked ? [...values, type] : values.filter(value => value !== type))} />
            ))}
          </div>
        </fieldset>}

      {filters && !locationInToolbar && <div className="mt-2 flex justify-end">
        <button type="button" onClick={() => setShowFilters((v) => !v)} aria-expanded={showFilters}
                aria-controls={`more-filters-${id}`}
                className="btn btn-secondary retro-compact-control gap-2 !px-3">
          <span aria-hidden className="grid size-5 shrink-0 place-items-center text-petrol">
            <svg viewBox="0 0 12 12" width="16" height="16" fill="currentColor" shapeRendering="crispEdges">
              <path d="M2 5h8v2H2z" />
              {!showFilters && <path d="M5 2h2v8H5z" />}
            </svg>
          </span>
          {showFilters ? "Fewer filters" : "More filters"}
          {activeFilters > 0 && (
            <span className="text-[0.8125rem] font-normal text-ink-muted tabular-nums">
              · {activeFilters} on
            </span>
          )}
        </button>
      </div>}

      {filters && (
        <div id={`more-filters-${id}`} hidden={!locationInToolbar && !showFilters} className="mt-4 space-y-4">
          <fieldset className="border-t border-line pt-2">
          <legend className="font-medium">Home preferences</legend>
          <div className="grid grid-cols-2 gap-2">
            {hasAnmeldung(country) && (
              <SearchFilter checked={anmeldung} onChange={setAnmeldung} label={german ? "Anmeldung möglich" : "Address registration possible"} />
            )}
            <SearchFilter checked={furnished} onChange={setFurnished} label="Furnished" />
            <SearchFilter checked={smokeFree} onChange={setSmokeFree} label={german ? "Rauchfrei" : "No indoor smoking"} />
            <SearchFilter checked={utilities} onChange={setUtilities} label="Utilities included" />
            <SearchFilter checked={pets} onChange={setPets} label="Pets allowed" />
            {canFilterSwaps && <SearchFilter checked={swapOnly} onChange={setSwapOnly} label="Swap possible" />}
            <SearchFilter checked={flintaOnly} onChange={setFlintaOnly} label="Only FLINTA housing" />
          </div>
          </fieldset>
          <details>
            <AccordionSummary count={amenities.length}>Amenities</AccordionSummary>
            <div className="mt-2 grid grid-cols-2 gap-2">
              {filterableAmenities.map(key => (
                <SearchFilter key={key} label={amenityLabels[key]} checked={amenities.includes(key)}
                  onChange={checked => setAmenities(values => checked ? [...values, key] : values.filter(value => value !== key))} />
              ))}
            </div>
          </details>
        </div>
      )}

      {!formId && <div className="mt-4 flex flex-wrap items-center justify-end gap-2">
      {locationInToolbar && <button type="button" className="btn btn-secondary min-h-11" onClick={resetFilters}>Reset filters</button>}
      <button type="submit" disabled={invalid || missingCurrency}
              className={`btn btn-primary !flex !min-h-12 ${locationInToolbar ? "" : "w-full"} ${compact ? "lg:!hidden" : ""}`}>
        {publishing ? "Continue" : locationInToolbar ? "Show results" : people ? "Find home seekers" : "Search homes"}
      </button>
      </div>}
    </form>
  );
}
