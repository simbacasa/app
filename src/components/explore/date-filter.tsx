"use client";

import { RetroDropdown } from "@/components/retro-dropdown";
import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { useExploreNavigate } from "@/components/explore/updates";
import { FilterArrow, FilterWindow } from "@/components/explore/filter-window";
import { Icon } from "@/components/v3/kit";
import { StayDateCalendar } from "@/components/date-range-calendar";
import { compactDateRange, fromDayNumber, orderDateInputs, toDayNumber, todayInBerlin } from "@/lib/dates";
import { exploreHref } from "@/lib/explore-href";
import { readStayLength, type StayLength } from "@/lib/explore-stay";

type Mode = "flexible" | "dates" | "length";
const presets = ["1:week", "2:week", "1:month", "2:month", "3:month", "6:month"];

export function ExploreDateFilter({ tab, start, end, length, locale }: {
  tab: "homes" | "people";
  start: string;
  end: string;
  length: StayLength | null;
  locale: "en" | "de";
}) {
  const de = locale === "de";
  const title = de ? "Wann?" : "When?";
  const params = useSearchParams();
  const navigate = useExploreNavigate();
  const [open, setOpen] = useState(false);
  const hasRange = Boolean(start && end);
  const activeMode = length ? "length" : hasRange ? "dates" : "flexible";
  const [mode, setMode] = useState<Mode>(activeMode);
  const [first, setFirst] = useState(start);
  const [last, setLast] = useState(end);
  const [preset, setPreset] = useState("1:month");
  const [nights, setNights] = useState("");
  const [moveIn, setMoveIn] = useState("");
  const today = fromDayNumber(todayInBerlin());
  const lengthLabel = (n: number, unit: StayLength["unit"]) => {
    const names = de ? { night: ["Nacht", "Nächte"], week: ["Woche", "Wochen"], month: ["Monat", "Monate"] }
      : { night: ["night", "nights"], week: ["week", "weeks"], month: ["month", "months"] };
    return `${n} ${names[unit][n === 1 ? 0 : 1]}`;
  };

  function show() {
    setMode(activeMode);
    setFirst(start);
    setLast(end);
    const selected = length ? `${length.amount}:${length.unit}` : "1:month";
    setPreset(presets.includes(selected) ? selected : "custom");
    setNights(length?.unit === "night" ? String(length.amount) : "");
    setMoveIn(length?.moveIn != null ? fromDayNumber(length.moveIn) : "");
    setOpen(true);
  }

  function apply(selected: Mode) {
    const next = new URLSearchParams(params.toString());
    const retainsSavedDates = selected === "dates" && first === params.get("checkIn") && last === params.get("checkOut");
    for (const key of ["checkIn", "checkOut", "when", "length", "lengthUnit", "moveIn", "n", "filters", "offer", "posted"]) next.delete(key);
    if (!retainsSavedDates) next.delete("mine");
    if (next.get("budgetUnit") === "total" && (selected !== "dates" || first !== params.get("checkIn") || last !== params.get("checkOut"))) {
      next.delete("budgetCurrency");
      next.delete("budgetUnit");
      next.delete("maxPrice");
    }
    if (selected === "dates") {
      const [from, to] = orderDateInputs(first, last);
      next.set("checkIn", from);
      next.set("checkOut", to);
    } else {
      if (selected === "length") {
        const [amount, unit] = preset === "custom" ? [nights, "night"] : preset.split(":");
        next.set("when", "length");
        next.set("length", amount);
        next.set("lengthUnit", unit);
        if (moveIn) next.set("moveIn", moveIn);
        if (!readStayLength(Object.fromEntries(next))) return;
      }
    }
    setOpen(false);
    navigate(exploreHref(tab, next));
  }

  const invalid = mode === "dates" ? !first || !last || first === last || first < today || last < today
    : mode === "length" && (Boolean(moveIn && moveIn < today)
      || (preset === "custom" && (!/^\d+$/.test(nights) || Number(nights) < 1 || Number(nights) > 366)));

  return (
    <div className="relative flex min-w-0 items-center border border-petrol bg-background">
      <button type="button" aria-haspopup="dialog" aria-expanded={open} className="flex min-h-11 min-w-0 flex-1 items-center gap-2 px-3 text-left text-sm max-md:justify-center text-petrol" onClick={() => open ? setOpen(false) : show()}>
        <Icon name="calendar" className="size-4 shrink-0" />
        <span className="truncate">{length ? lengthLabel(length.amount, length.unit) : hasRange ? compactDateRange(toDayNumber(start), toDayNumber(end), locale) : title}</span>
        {activeMode === "flexible" && <FilterArrow />}
      </button>
      {activeMode !== "flexible" && <button type="button" aria-label={de ? "Zeitraum löschen" : "Clear stay filter"} onClick={() => apply("flexible")}
        className="min-h-11 min-w-11 border-l border-petrol text-xl text-petrol hover:bg-petrol-tint">×</button>}
      {open && <FilterWindow title={de ? "Wann und wie lange" : "When & how long"} onClose={() => setOpen(false)} writing={mode === "dates"} wide={mode === "dates"} footer={<div className="flex justify-end">
        <button type="button" disabled={invalid} onClick={() => apply(mode)} className="btn btn-primary">{de ? "Ergebnisse ansehen" : "Show results"}</button>
      </div>}>
        <fieldset className="mb-4 grid gap-2">
          <legend className="label">{de ? "Zeitraum wählen" : "Choose when you’d like to stay"}</legend>
          {([
            ["flexible", de ? "Flexibel" : "Flexible"],
            ["dates", de ? "Feste Reisedaten" : "Specific dates"],
            ["length", de ? "Bestimmte Aufenthaltsdauer" : "A certain length of stay"],
          ] as const).map(([value, label]) => <label key={value} className="flex min-h-11 items-center gap-2 border border-line bg-paper px-3 text-sm has-checked:bg-petrol-tint">
            <input type="radio" name="stay-filter-mode" checked={mode === value} onChange={() => setMode(value)} />{label}
          </label>)}
        </fieldset>
        {mode === "dates" && <>
          <div className="mb-3 grid grid-cols-2 gap-2">
            <label className="min-w-0 text-sm">{de ? "Anreise" : "Start date"}
              <input className="field min-w-0" type="date" min={today} max="9999-12-31" value={first} onChange={event => setFirst(event.currentTarget.value)} />
            </label>
            <label className="min-w-0 text-sm">{de ? "Abreise" : "End date"}
              <input className="field min-w-0" type="date" min={today} max="9999-12-31" value={last} onChange={event => setLast(event.currentTarget.value)} />
            </label>
          </div>
          <div className="explore-filter-calendar">
            <StayDateCalendar inline today={today} checkIn={first} checkOut={last} locale={locale}
              onSelect={(from, to) => { setFirst(from); setLast(to); }} />
          </div>
        </>}
        {mode === "length" && <div className="grid gap-3">
          <label className="text-sm">{de ? "Aufenthaltsdauer" : "Length of stay"}
            <RetroDropdown className="mt-1 flex w-full" label={de ? "Aufenthaltsdauer" : "Length of stay"}
              value={preset} onChange={setPreset} options={[
                ...presets.map(value => {
                  const [n, unit] = value.split(":");
                  return { value, label: lengthLabel(Number(n), unit === "week" ? "week" : "month") };
                }),
                { value: "custom", label: de ? "Eigene Dauer" : "Custom length" },
              ]} />
          </label>
          {preset === "custom" && <label className="text-sm">{de ? "Anzahl der Nächte" : "Number of nights"}
            <input className="field" type="number" min={1} max={366} step={1} value={nights} onChange={event => setNights(event.target.value)} />
          </label>}
          <label className="text-sm">{de ? "Gewünschter Einzug (optional)" : "Preferred move-in date (optional)"}
            <input type="date" className="field" min={today} max="9999-12-31" value={moveIn} onChange={event => setMoveIn(event.target.value)} />
          </label>
          {moveIn && <p className="text-sm text-ink-muted">{de ? "Die Ergebnisse beginnen an diesem Datum." : "Results will start on this date."}</p>}
        </div>}
      </FilterWindow>}
    </div>
  );
}
