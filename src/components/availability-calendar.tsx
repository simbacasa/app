import { formatOpenEnded } from "@/lib/open-ended-availability";
import { AvailabilityDialog } from "@/components/availability-dialog";
import { availabilityOverview } from "@/lib/availability-overview";
import { Icon } from "@/components/v3/kit";
import { AvailabilityMonths } from "@/components/availability-months";
import { listingDetailCopy, type ListingLocale } from "@/lib/listing-detail-copy";
import { calendarMonth, fromDayNumber, rentalDateHint, rentalDateRange, todayInBerlin } from "@/lib/dates";
import type { Block } from "@/lib/matching";

/**
 * The host's availability, month by month.
 *
 * Flexible days use their own colour: the host is offering
 * them but isn't certain yet. They match exactly like any other available day
 * — the distinction is for the seeker's judgement, not the algorithm's.
 */
export function AvailabilityCalendar({
  blocks,
  flexibleDays,
  openEndedStartDay,
  minimumNights,
  locale = "en",
  popup = false,
}: {
  blocks: Block[];
  flexibleDays: number[];
  openEndedStartDay?: number | null;
  minimumNights?: number | null;
  locale?: ListingLocale;
  popup?: boolean;
}) {
  const copy = listingDetailCopy[locale];
  const today = todayInBerlin();
  const remaining = blocks.filter((block) => block.endDay > today);
  const { available, flexible, ranges, months } = availabilityOverview(remaining, flexibleDays);
  const open = openEndedStartDay != null;
  if (!ranges.length && !open) return <p className="text-sm text-ink-muted">{copy.noDates}</p>;

  const monthsToShow = open ? [...new Set([...months, fromDayNumber(Math.max(today, openEndedStartDay)).slice(0, 7)])].sort() : months;
  const grids = monthsToShow.map((key) => {
    const [year, month] = key.split("-").map(Number);
    return calendarMonth(year, month - 1, locale);
  });

  const calendar = (
    <div>
    {open && <p className="mb-3 text-sm text-petrol">{formatOpenEnded(openEndedStartDay, minimumNights, locale)}</p>}
    <AvailabilityMonths locale={locale} months={grids.map((g) => (
        <div key={g.label}>
          <p className="text-sm font-medium mb-2">{g.label}</p>
          <div className="grid grid-cols-7 gap-y-1 text-center">
            {g.weekdays.map((d, i) => (
              <span key={i} className="text-[10px] text-ink-faint pb-1">{d}</span>
            ))}
            {g.days.map((day, i) =>
              day === null ? (
                <span key={i} />
              ) : (
                <span
                  key={i}
                  className={[
                    "text-xs py-1",
                    (available.has(day) || open && day >= Math.max(openEndedStartDay, today))
                      ? flexible.has(day)
                        ? "bg-flexible-soft text-flexible font-medium"
                        : "bg-accent-soft text-accent-ink font-medium"
                      : "text-ink-faint",
                  ].join(" ")}
                  title={flexible.has(day) ? copy.maybeHint : undefined}
                >
                  {new Date(fromDayNumber(day) + "T00:00:00Z").getUTCDate()}
                </span>
              ),
            )}
          </div>
        </div>
      ))} />

    <div className="mt-5 flex flex-wrap gap-4 text-xs text-ink-faint">
      <Key className="bg-accent-soft" label={copy.availableKey} />
      {ranges.some(({ maybe }) => maybe) && <Key className="bg-flexible-soft" label={copy.maybeKey} />}
    </div>
  </div>
  );

  return (
    <div>
      <div className="flex items-start gap-2">
        <Icon name="calendar" className="mt-0.5 size-4 text-petrol" />
        <div className="min-w-0">
          <p className="text-xs text-ink-muted" id="listing-available-dates">{copy.available}{!open && ` · ${rentalDateHint[locale]}`}</p>
          <ul className="mt-0.5 space-y-0.5" aria-labelledby="listing-available-dates">
            {open && <li className="text-[1.0625rem] font-semibold text-petrol">{formatOpenEnded(openEndedStartDay, minimumNights, locale)}</li>}
            {remaining.map(({ startDay, endDay }) => {
              const tentative = flexibleDays.some(day => day >= Math.max(startDay, today) && day < endDay);
              return <li key={startDay} className="text-[1.0625rem] font-semibold text-petrol">
                {rentalDateRange(startDay, endDay, locale)}
                {tentative && <span className="block text-xs font-normal text-ink-muted">{locale === "de" ? "Teils nach Absprache" : "Some dates by agreement"}</span>}
              </li>;
            })}
          </ul>
        </div>
      </div>
      {popup ? <AvailabilityDialog title={copy.viewCalendar}>{calendar}</AvailabilityDialog> : <details className="group/calendar mt-0.5">
        <summary className="v6-link min-h-11 w-fit cursor-pointer list-none py-3 text-sm [&::-webkit-details-marker]:hidden">
          <span className="group-open/calendar:hidden">{copy.viewCalendar} ›</span>
          <span className="hidden group-open/calendar:inline">{copy.hideCalendar}</span>
        </summary>
        {calendar}
      </details>}
    </div>
  );
}

function Key({ className, label }: { className: string; label: string }) {
  return (
    <span className="flex items-center gap-1.5">
      <span className={`size-3 ${className}`} aria-hidden />
      {label}
    </span>
  );
}
