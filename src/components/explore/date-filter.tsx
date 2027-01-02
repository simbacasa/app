"use client";

import { RetroDropdown } from "@/components/retro-dropdown";
import { useId, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useExploreNavigate } from "@/components/explore/updates";
import { FilterArrow, FilterWindow, useOpensBelow } from "@/components/explore/filter-window";
import { Icon } from "@/components/v3/kit";
import { DateRangeCalendar } from "@/components/date-range-calendar";
import { compactDateRange, formatDay, fromDayNumber, toDayNumber, todayInBerlin } from "@/lib/dates";
import { exploreHref } from "@/lib/explore-href";
import { stayLengthEnd, stayLengthLabel, stayNote, type StayLength } from "@/lib/explore-stay";

const presets = ["1:week", "2:week", "1:month", "2:month", "3:month", "6:month"];
const whole = "whole";

function dayOrNull(value: string) {
  try { return toDayNumber(value); } catch { return null; }
}

/** Dates first, then how long: a period alone means all of it, with a length any part of it. */
export function ExploreDateFilter({ tab, start, end, length, openStart, locale }: {
  tab: "homes" | "people";
  start: string;
  end: string;
  length: StayLength | null;
  /** A start date without an end date. */
  openStart: number | null;
  locale: "en" | "de";
}) {
  const de = locale === "de";
  const homes = tab === "homes";
  const id = useId();
  const params = useSearchParams();
  const navigate = useExploreNavigate();
  const [open, setOpen] = useState(false);
  const [first, setFirst] = useState("");
  const [last, setLast] = useState("");
  // Computers: the date our own calendar is open for. Phones bring their own.
  const [picking, setPicking] = useState<"first" | "last" | null>(null);
  const untilField = useRef<HTMLButtonElement>(null);
  const below = useOpensBelow();
  const [stay, setStay] = useState(whole);
  const [nights, setNights] = useState("");
  const today = fromDayNumber(todayInBerlin());
  const active = Boolean(length || (start && end) || openStart !== null);
  const lengthStart = length?.moveIn ?? length?.earliest ?? null;

  function show() {
    const from = length ? lengthStart : openStart;
    setFirst(start || (from === null ? "" : fromDayNumber(from)));
    setLast(end || (length?.latest != null ? fromDayNumber(length.latest) : ""));
    const chosen = length ? `${length.amount}:${length.unit}` : whole;
    setStay(!length || presets.includes(chosen) ? chosen : "custom");
    setNights(length ? String(length.unit === "night" ? length.amount : stayLengthEnd(toDayNumber(today), length) - toDayNumber(today)) : "");
    setPicking(null);
    setOpen(true);
  }

  function chooseFirst(value: string) {
    setFirst(value);
    // An end date that no longer fits is chosen again.
    if (last && value >= last) setLast("");
  }

  function pick(day: number) {
    const value = fromDayNumber(day);
    if (picking === "first") {
      chooseFirst(value);
      setPicking("last");
    } else {
      setLast(value);
      setPicking(null);
    }
    untilField.current?.focus({ preventScroll: true });
  }

  const [amount, unit] = stay === "custom" ? [Number(nights), "night" as const]
    : [Number(stay.split(":")[0]), stay.endsWith("week") ? "week" as const : "month" as const];
  const partial = homes && stay !== whole;
  // Only an end date means from today.
  const [from, until] = last ? [first || today, last] : [first, ""];
  const fromDay = dayOrNull(from);
  const untilDay = dayOrNull(until);
  const earliestEnd = Math.max(toDayNumber(today), fromDay ?? 0) + 1;
  const past = Boolean((from && from < today) || (until && until <= today));
  const backwards = Boolean(until && until <= from);
  const lengthMissing = partial && (!Number.isInteger(amount) || amount < 1 || amount > 366);
  const tooShort = partial && !lengthMissing && fromDay !== null && untilDay !== null && stayLengthEnd(fromDay, { amount, unit }) > untilDay;
  const invalid = past || backwards || lengthMissing || tooShort;
  const hint = past ? (de ? "Bitte wähle Daten in der Zukunft." : "Please choose dates from today on.")
    : backwards ? (de ? "Das Enddatum muss nach dem Startdatum liegen." : "Until needs to be after From.")
    : tooShort ? (de ? "Dein Zeitraum ist kürzer als dieser Aufenthalt." : "Your dates are shorter than this stay.")
    : lengthMissing ? null
    : homes ? stayNote({ start: fromDay, end: untilDay, length: partial ? stayLengthLabel(amount, unit, de) : null }, de) : null;

  function apply(clear = false) {
    const next = new URLSearchParams(params.toString());
    const exact = !clear && !partial && Boolean(from && until);
    const unchanged = exact && from === params.get("checkIn") && until === params.get("checkOut");
    for (const key of ["checkIn", "checkOut", "when", "length", "lengthUnit", "moveIn", "earliest", "latest", "n", "filters", "offer", "posted"]) next.delete(key);
    if (!unchanged) {
      next.delete("mine");
      if (next.get("budgetUnit") === "total") for (const key of ["budgetCurrency", "budgetUnit", "maxPrice"]) next.delete(key);
    }
    if (exact) {
      next.set("checkIn", from);
      next.set("checkOut", until);
    } else if (!clear && (partial || from)) {
      next.set("when", partial ? "length" : "from");
      if (from) next.set("earliest", from);
      if (partial) {
        next.set("length", String(amount));
        next.set("lengthUnit", unit);
        if (until) next.set("latest", until);
      }
    }
    setOpen(false);
    navigate(exploreHref(tab, next));
  }

  const month = (day: number) => new Intl.DateTimeFormat(de ? "de-DE" : "en-GB", { month: "short", timeZone: "UTC" }).format(day * 86_400_000);
  function label() {
    if (start && end) return compactDateRange(toDayNumber(start), toDayNumber(end), locale);
    if (openStart !== null) return `${de ? "Ab" : "From"} ${compactDateRange(openStart, openStart, locale)}`;
    if (!length) return de ? "Wann?" : "When?";
    const name = stayLengthLabel(length.amount, length.unit, de);
    if (lengthStart === null) return name;
    if (length.latest == null) return `${name} ${de ? "ab" : "from"} ${month(lengthStart)}`;
    const months = [...new Set([month(lengthStart), month(length.latest)])];
    return `${name}, ${months.join(de ? " bis " : " to ")}`;
  }

  return (
    <div className="relative flex min-w-0 items-center border border-petrol bg-background">
      <button type="button" aria-haspopup="dialog" aria-expanded={open} className="flex min-h-11 min-w-0 flex-1 items-center gap-2 px-3 text-left text-sm max-md:justify-center text-petrol" onClick={() => open ? setOpen(false) : show()}>
        <Icon name="calendar" className="size-4 shrink-0" />
        <span className="truncate">{label()}</span>
        {!active && <FilterArrow />}
      </button>
      {active && <button type="button" aria-label={de ? "Zeitraum löschen" : "Clear stay filter"} onClick={() => apply(true)}
        className="min-h-11 min-w-11 border-l border-petrol text-xl text-petrol hover:bg-petrol-tint">×</button>}
      {open && <FilterWindow title={homes ? (de ? "Wann und wie lange" : "When & how long") : (de ? "Wann?" : "When?")} onClose={() => setOpen(false)} framed compactFrame centerCompact wide={picking !== null}
        footer={<div className="flex flex-wrap justify-end gap-2">
          <button type="button" className="btn btn-secondary" onClick={() => apply(true)}>{de ? "Zurücksetzen" : "Reset"}</button>
          <button type="button" disabled={invalid} onClick={() => apply()} className="btn btn-primary">{de ? "Ergebnisse ansehen" : "Show results"}</button>
        </div>}>
        <fieldset className="mb-3">
          <legend className="label">{homes ? (de ? "Wann möchtest du dort wohnen?" : "When would you like to stay?") : (de ? "Wann ist dein Zuhause frei?" : "When is your home free?")}</legend>
          <div className="grid grid-cols-2 gap-2">
            {(["first", "last"] as const).map(field => {
              const name = field === "first" ? (de ? "Von" : "From") : (de ? "Bis (optional)" : "Until (optional)");
              const value = field === "first" ? first : last;
              const day = dayOrNull(value);
              return below ? <div key={field} className="min-w-0 text-sm">
                <span id={`${id}-${field}`}>{name}</span>
                <button ref={field === "last" ? untilField : undefined} type="button" id={`${id}-${field}-day`} aria-labelledby={`${id}-${field} ${id}-${field}-day`}
                  aria-expanded={picking === field} onClick={() => setPicking(picking === field ? null : field)}
                  className="field flex min-w-0 items-center justify-between gap-2 text-left aria-expanded:border-petrol aria-expanded:!bg-petrol-tint">
                  <span className={day === null ? "text-ink-muted" : ""}>{day === null ? (de ? "Datum" : "Date") : formatDay(day, locale)}</span>
                  <Icon name="calendar" className="size-4 shrink-0 text-petrol" />
                </button>
              </div> : <label key={field} className="min-w-0 text-sm">{name}
                <input className="field min-w-0" type="date" max="9999-12-31" value={value}
                  min={field === "first" ? today : fromDayNumber(earliestEnd)}
                  onChange={event => (field === "first" ? chooseFirst : setLast)(event.currentTarget.value)} />
              </label>;
            })}
          </div>
        </fieldset>
        {below && picking && <div className="explore-filter-calendar" onKeyDown={event => {
          if (event.key !== "Escape") return;
          event.preventDefault();
          setPicking(null);
          untilField.current?.focus({ preventScroll: true });
        }}>
          <DateRangeCalendar key={picking} inline locale={locale} lastDay={toDayNumber("9999-12-31")}
            firstDay={picking === "first" ? toDayNumber(today) : earliestEnd}
            startDay={dayOrNull(first)} endDay={untilDay} openAt={dayOrNull(picking === "first" ? first : last)} onSelect={() => {}} onDay={pick} />
          {picking === "last" && last && <button type="button" className="v6-link action-text mt-2 min-h-11 text-sm" onClick={() => { setLast(""); setPicking(null); untilField.current?.focus({ preventScroll: true }); }}>
            {de ? "Ohne Enddatum" : "No end date"}
          </button>}
        </div>}
        <div className="grid content-start gap-3">
          {homes && <div className="text-sm">
            <label htmlFor={`${id}-stay`} className="label">{de ? "Wie lange?" : "How long?"}</label>
            <RetroDropdown id={`${id}-stay`} className="flex w-full" label={de ? "Wie lange?" : "How long?"} value={stay} onChange={setStay} options={[
              { value: whole, label: last ? (de ? "Die ganze Zeit" : "The whole time") : (de ? "Beliebig lang" : "Any length") },
              ...presets.map(value => ({ value, label: stayLengthLabel(Number(value.split(":")[0]), value.endsWith("week") ? "week" : "month", de) })),
              { value: "custom", label: de ? "Eigene Dauer" : "Custom length" },
            ]} />
          </div>}
          {partial && stay === "custom" && <label className="text-sm">{de ? "Anzahl der Nächte" : "Number of nights"}
            <input className="field" type="number" min={1} max={366} step={1} value={nights} onChange={event => setNights(event.target.value)} />
          </label>}
          {hint && <p role="status" className="text-sm text-ink-muted">{hint}</p>}
        </div>
      </FilterWindow>}
    </div>
  );
}
