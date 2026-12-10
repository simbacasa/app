"use client";

import { StayDateCalendar } from "./date-range-calendar";
import { RetroError } from "@/components/v6/retro-error";
import { useRouter, useSearchParams } from "next/navigation";
import { noticeboardNeighbourhood, selectedDistricts } from "@/lib/noticeboard-search";
import { exploreHref } from "@/lib/explore-href";
import { useState, useMemo, useId } from "react";
import { toDayNumber } from "@/lib/dates";
import { areasFor, hasAnmeldung } from "@/lib/areas";
import { currencyFor, currencySymbol } from "@/lib/currency";
import { isPricePeriod, suggestBudgetPeriod, type PricePeriod } from "@/lib/pricing";
import type { PlaceSuggestion } from "@/lib/geo";
import { PlaceInput, placeFromParams, placeToParams } from "./place-input";

/**
 * The seeker's own dates, exactly. No flexibility controls here on purpose:
 * people know when they need a place. Flexibility is the host's to offer, and
 * near-miss results below the exact ones are where it surfaces.
 */
export function SearchForm({ compact = false, canFilterSwaps = false, onSearch, mode, onQuery, scopedCountry }: {
  compact?: boolean; canFilterSwaps?: boolean; onSearch?: () => void;
  /** Defaults to the page: People on Explore → People looking, homes elsewhere. "share" is Share a home's quick start. */
  mode?: "homes" | "people" | "share" | "publish-search";
  /** Instead of opening the results, hand the checked query over (the pop-ups). */
  onQuery?: (q: URLSearchParams) => void;
  scopedCountry?: string;
}) {
  const router = useRouter();
  const params = useSearchParams();
  // Find someone to host reads the same fields from a host's side.
  const kind = mode ?? (params.get("tab") === "people" ? "people" : "homes");
  // Share a home asks the same things from a host's side.
  const people = kind === "share" || kind === "people";
  const publishing = kind === "share" || kind === "publish-search";
  const needsDates = kind === "homes";
  const filters = !people && !publishing;
  const id = useId();

  const today = useMemo(() => new Date().toISOString().slice(0, 10), []);
  const [place, setPlace] = useState<PlaceSuggestion | null>(() => placeFromParams(new URLSearchParams(params.toString())));
  const [scope, setScope] = useState(() => ({ city: params.get("boardCity") ?? params.get("city") }));
  const [districts, setDistricts] = useState(() => selectedDistricts(params.get("districts") ?? params.get("boardArea")));
  const [showDistricts, setShowDistricts] = useState(districts.length > 0);
  const city = place?.name ?? scope.city;
  const country = place?.country ?? (scope.city ? scopedCountry ?? params.get("country") : null);
  const districtOptions = city && country && !publishing
    ? [...new Map([...areasFor(city, country), ...districts].map((district) => [noticeboardNeighbourhood(district), district])).values()]
    : [];
  const german = params.get("lang") === "de";
  const [checkIn, setCheckIn] = useState(params.get("checkIn") ?? "");
  const [checkOut, setCheckOut] = useState(params.get("checkOut") ?? "");
  const [guests, setGuests] = useState(params.get("guests") ?? "1");
  const [maxPrice, setMaxPrice] = useState(params.get("maxPrice") ?? "");
  // Old links without a unit meant a nightly budget.
  const [budgetUnit, setBudgetUnit] = useState<PricePeriod | null>(() => {
    const u = params.get("budgetUnit");
    return isPricePeriod(u) ? u : params.get("maxPrice") ? "night" : null;
  });
  const [roomType, setRoomType] = useState(params.get("roomType") ?? "");
  const [flintaOnly, setFlintaOnly] = useState(params.get("flintaOnly") === "1");
  const [anmeldung, setAnmeldung] = useState(params.get("anmeldung") === "1");
  const [swapOnly, setSwapOnly] = useState(canFilterSwaps && params.get("swap") === "1");
  const [pets, setPets] = useState(params.get("pets") === "1");
  // Secondary filters start folded away everywhere; open only if one is on.
  const activeFilters =
    [flintaOnly, anmeldung && hasAnmeldung(country), pets, canFilterSwaps && swapOnly]
      .filter(Boolean).length;
  const [showFilters, setShowFilters] = useState(activeFilters > 0);

  const nights =
    checkIn && checkOut
      ? (() => {
          try { return toDayNumber(checkOut) - toDayNumber(checkIn); } catch { return 0; }
        })()
      : 0;

  const invalid = Boolean(checkIn && checkOut && nights < 1);
  // Until someone picks a unit, the dates suggest one: a month-long stay is
  // usually budgeted per month, a short one per night.
  const unit: PricePeriod = budgetUnit ?? suggestBudgetPeriod(nights);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    // People can be browsed without dates; homes need them.
    if (invalid || (needsDates && !checkIn) || !checkIn !== !checkOut) return;

    const q = new URLSearchParams();
    if (place) placeToParams(place, q);
    else if (scope.city) {
      q.set("boardCity", scope.city);
      if (country) {
        q.set("country", country);
        q.set("boardCountry", country);
      }
    }
    if (!publishing && city && districts.length) q.set("districts", districts.join("|"));
    const lang = params.get("lang");
    if (lang) q.set("lang", lang);
    if (checkIn) q.set("checkIn", checkIn);
    if (checkOut) q.set("checkOut", checkOut);
    q.set("guests", guests);
    // Prices are in local currencies, so a budget needs a city to be in one.
    if (maxPrice && (place || (scope.city && country))) { q.set("maxPrice", maxPrice); q.set("budgetUnit", unit); }
    if (roomType) q.set("roomType", roomType);
    if (flintaOnly) q.set("flintaOnly", "1");
    if (anmeldung && hasAnmeldung(country)) q.set("anmeldung", "1");
    if (pets) q.set("pets", "1");
    if (!filters) {
      // Filters below describe a home, not a person: they stay on Places.
      for (const k of ["flintaOnly", "anmeldung", "pets"]) q.delete(k);
    } else if (canFilterSwaps && swapOnly) q.set("swap", "1");
    if (onQuery) onQuery(q);
    else router.push(exploreHref(people ? "people" : "homes", q));
    onSearch?.();
  }

  return (
    <form onSubmit={submit} suppressHydrationWarning className={`v3-search ${compact ? "p-4 lg:p-5" : "p-4 sm:p-6"}`}>
      {/* The essentials, always visible. On a wide screen with `compact`
          (the results page) they sit in one row with the button. */}
      <div className={compact
        ? "grid gap-3 grid-cols-2 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_minmax(0,1fr)_5.5rem_auto] lg:items-end"
        : "grid gap-3 grid-cols-2 sm:grid-cols-[1fr_1fr_6rem]"}>
        <div className={compact ? "col-span-2 lg:col-span-1" : "col-span-2 sm:col-span-3"}>
          <label className="label" htmlFor={`place-${id}`}>Where</label>
          <PlaceInput id={`place-${id}`} place={place} initialText={scope.city ?? undefined}
            onEdit={() => { setScope({ city: null }); setDistricts([]); setShowDistricts(false); }}
            onChange={setPlace} placeholder={publishing ? "Your city or area" : "Any city, or leave empty"} />
          {districtOptions.length > 0 && (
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
                        className={`min-h-11 border px-2.5 text-sm ${active ? "border-petrol bg-petrol text-background" : "border-line-strong text-petrol hover:bg-petrol-tint"}`}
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
          )}
        </div>
        <div>
          <label className="label" htmlFor={`checkIn-${id}`}>{people ? "Free from" : publishing ? "Move in" : "Check in"}</label>
          <input suppressHydrationWarning id={`checkIn-${id}`} type="date" max="9999-12-31" className="field" required={needsDates || Boolean(checkOut)} min={today}
                 value={checkIn} onInput={(e) => setCheckIn(e.currentTarget.value)} />
        </div>
        <div>
          <label className="label" htmlFor={`checkOut-${id}`}>{people ? "Free until" : publishing ? "Move out" : "Check out"}</label>
          <input suppressHydrationWarning id={`checkOut-${id}`} type="date" max="9999-12-31" className="field" required={needsDates || Boolean(checkIn)} min={checkIn || today}
                 value={checkOut} onInput={(e) => setCheckOut(e.currentTarget.value)} />
        </div>
        <div className={compact ? "col-span-2 lg:col-span-1" : "col-span-2 sm:col-span-1"}>
          <label className="label" htmlFor={`guests-${id}`}>{people ? "Room for" : "People"}</label>
          <input suppressHydrationWarning id={`guests-${id}`} type="number" min={1} max={20} className="field"
                 value={guests} onChange={(e) => setGuests(e.target.value)} />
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

      {/* Budget and type of place: two of the first things people decide. */}
      <div className="mt-3 grid gap-3 grid-cols-2">
        <div className="col-span-2 sm:col-span-1">
          <label className="label" htmlFor={`maxPrice-${id}`}>
            {people ? "Your price" : "Budget"}{country ? ` (${currencySymbol(currencyFor(country))})` : ""}
          </label>
          <div className="flex gap-2">
            <input suppressHydrationWarning id={`maxPrice-${id}`} type="number" min={0} inputMode="numeric"
                   className="field min-w-0 flex-1"
                   placeholder="Any" aria-describedby={country ? undefined : `budget-hint-${id}`}
                   value={maxPrice} onChange={(e) => setMaxPrice(e.target.value)} />
            <select suppressHydrationWarning aria-label={people ? "Price per" : "Budget per"} className="field !w-auto shrink-0"
                    value={unit}
                    onChange={(e) => setBudgetUnit(e.target.value as PricePeriod)}>
              <option value="night">per night</option>
              <option value="week">per week</option>
              <option value="month">per month</option>
            </select>
          </div>
          {!country && <p id={`budget-hint-${id}`} className={`mt-1 text-[0.8125rem] ${maxPrice ? "font-medium text-ink" : "text-ink-muted"}`}>{people ? "Choose a city to set a price." : "Choose a city to set a budget."}</p>}
        </div>
        <div className="col-span-2 sm:col-span-1">
          <label className="label" htmlFor={`roomType-${id}`}>{people ? "You offer" : "Type of place"}</label>
          <select suppressHydrationWarning id={`roomType-${id}`} className="field" value={roomType}
                  onChange={(e) => setRoomType(e.target.value)}>
            <option value="">Any</option>
            <option value="whole_flat">Whole flat</option>
            <option value="shared">Shared flat</option>
          </select>
        </div>
      </div>

      {filters && <div className="mt-2 flex justify-end">
        <button type="button" onClick={() => setShowFilters((v) => !v)} aria-expanded={showFilters}
                aria-controls={`more-filters-${id}`}
                className="btn btn-secondary gap-2 !px-3 !text-sm">
          <span aria-hidden className="grid size-4 shrink-0 place-items-center border border-current text-petrol">
            <svg viewBox="0 0 12 12" width="12" height="12" fill="currentColor" shapeRendering="crispEdges">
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

      {filters && showFilters && (
        <div id={`more-filters-${id}`} className="mt-2 pt-4 border-t border-dashed border-line-strong grid gap-4 sm:grid-cols-2">
          <div className="grid grid-cols-2 gap-2 sm:col-span-2 lg:grid-cols-4">
            {hasAnmeldung(country) && (
              <SearchFilter checked={anmeldung} onChange={setAnmeldung} label="Anmeldung possible" />
            )}
            <SearchFilter checked={pets} onChange={setPets} label="Pets allowed" />
            {canFilterSwaps && <SearchFilter checked={swapOnly} onChange={setSwapOnly} label="Swap possible" />}
            <SearchFilter checked={flintaOnly} onChange={setFlintaOnly} label="Only FLINTA housing" />
          </div>
        </div>
      )}

      <button type="submit" disabled={invalid}
              className={`btn btn-primary mt-4 !flex w-full !min-h-12 ${compact ? "lg:!hidden" : ""}`}>
        {publishing ? "Continue" : people ? "Show who fits" : "Search homes"}
      </button>
    </form>
  );
}


function SearchFilter({ checked, onChange, label }: {
  checked: boolean; onChange: (checked: boolean) => void; label: string;
}) {
  return (
    <label className="flex min-h-11 cursor-pointer items-center gap-2 border border-petrol px-2.5 py-2 text-sm leading-tight text-petrol shadow-[inset_1px_1px_0_var(--color-surface),inset_-2px_-2px_0_var(--color-line-strong)] hover:bg-petrol-tint has-[:checked]:border-petrol-deep has-[:checked]:bg-petrol has-[:checked]:text-background has-[:checked]:shadow-[inset_1px_1px_0_var(--color-petrol-deep)] has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-petrol">
      <input suppressHydrationWarning type="checkbox" className="peer sr-only" checked={checked}
             onChange={(event) => onChange(event.target.checked)} />
      <span aria-hidden="true" className="grid size-4 shrink-0 place-items-center border border-current peer-checked:border-gold peer-checked:bg-gold peer-checked:text-petrol-deep">
        {checked && (
          <svg width="12" height="12" viewBox="0 0 12 12" fill="currentColor" shapeRendering="crispEdges">
            <path d="M2 5h2v2h2V5h2V3h2v3H8v2H6v2H4V8H2z" />
          </svg>
        )}
      </span>
      {label}
    </label>
  );
}
