"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { RetroDialog } from "@/components/v6/retro-dialog";
import { Icon } from "@/components/v3/kit";
import { StayDateCalendar } from "@/components/date-range-calendar";
import { fromDayNumber, orderDateInputs, todayInBerlin } from "@/lib/dates";
import { exploreHref } from "@/lib/explore-href";

const shortDate = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
const fullDate = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

export function ExploreDateFilter({ tab, start, end }: { tab: "homes" | "people"; start: string; end: string }) {
  const params = useSearchParams();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [first, setFirst] = useState(start);
  const [last, setLast] = useState(end);
  const today = fromDayNumber(todayInBerlin());
  const hasRange = Boolean(start && end);
  const format = start.slice(0, 4) === end.slice(0, 4) ? shortDate : fullDate;

  function apply(from: string, to: string) {
    const next = new URLSearchParams(params.toString());
    for (const key of ["checkIn", "checkOut", "n", "filters", "mine", "offer", "posted"]) next.delete(key);
    if (from && to) {
      next.set("checkIn", from);
      next.set("checkOut", to);
    } else if (next.get("budgetUnit") === "total") {
      next.delete("budgetUnit");
      next.delete("maxPrice");
    }
    setOpen(false);
    router.push(exploreHref(tab, next), { scroll: false });
  }

  return (
    <div className="flex min-w-0 items-center border border-petrol bg-background">
      <button type="button" aria-haspopup="dialog"
        className={`flex min-h-11 min-w-0 flex-1 items-center gap-2 px-3 text-left text-sm text-petrol ${hasRange ? "" : "action-text"}`}
        onClick={() => { setFirst(start); setLast(end); setOpen(true); }}>
        <Icon name="calendar" className="size-4 shrink-0" />
        {hasRange ? `${format.format(new Date(start))} – ${format.format(new Date(end))}` : "Select dates"}
      </button>
      {hasRange && <button type="button" aria-label="Clear dates" onClick={() => apply("", "")}
        className="min-h-11 min-w-11 border-l border-petrol text-xl text-petrol hover:bg-petrol-tint">×</button>}
      {open && <RetroDialog title="Select dates" onClose={() => setOpen(false)} lockScroll>
        <div className="mb-3 grid grid-cols-2 gap-2">
          <label className="min-w-0 text-sm">Start date
            <input className="field min-w-0" type="date" min={today} max="9999-12-31" value={first}
              onInput={event => {
                const value = event.currentTarget.value;
                setFirst(value);
                if (value >= today && last >= today && value !== last) apply(...orderDateInputs(value, last));
              }} />
          </label>
          <label className="min-w-0 text-sm">End date
            <input className="field min-w-0" type="date" min={today} max="9999-12-31" value={last}
              onInput={event => {
                const value = event.currentTarget.value;
                setLast(value);
                if (value >= today && first >= today && value !== first) apply(...orderDateInputs(first, value));
              }} />
          </label>
        </div>
        <StayDateCalendar inline today={today} checkIn={first} checkOut={last} onSelect={apply} />
      </RetroDialog>}
    </div>
  );
}
