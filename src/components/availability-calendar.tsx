import { availabilityOverview } from "@/lib/availability-overview";
import { Icon } from "@/components/v3/kit";
import { AvailabilityMonths } from "@/components/availability-months";
import { listingDateRange, listingDetailCopy, type ListingLocale } from "@/lib/listing-detail-copy";
import { calendarMonth, fromDayNumber, todayInBerlin } from "@/lib/dates";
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
  locale = "en",
}: {
  blocks: Block[];
  flexibleDays: number[];
  locale?: ListingLocale;
}) {
  const copy = listingDetailCopy[locale];
  const today = todayInBerlin();
  const remaining = blocks.filter((block) => block.endDay > today);
  const { available, flexible, ranges, months } = availabilityOverview(remaining, flexibleDays);
  if (!ranges.length) return <p className="text-sm text-ink-muted">{copy.noDates}</p>;

  const grids = months.map((key) => {
    const [year, month] = key.split("-").map(Number);
    return calendarMonth(year, month - 1, locale);
  });

  return (
    <div>
      <div className="flex items-start gap-2">
        <Icon name="calendar" className="mt-0.5 size-4 text-petrol" />
        <div className="min-w-0">
          <p className="text-xs text-ink-muted" id="listing-available-dates">{copy.available}</p>
          <ul className="mt-0.5 space-y-0.5" aria-labelledby="listing-available-dates">
            {ranges.map(({ start, last, maybe }) => (
              <li key={start} className={maybe ? "text-sm text-ink-muted" : "text-[1.0625rem] font-semibold text-petrol"}>
                {listingDateRange(start, last, locale)}
                {maybe && <span> · {copy.maybe}</span>}
              </li>
            ))}
          </ul>
        </div>
      </div>
      <details className="group/calendar mt-0.5">
        <summary className="v6-link min-h-11 w-fit cursor-pointer list-none py-3 text-sm [&::-webkit-details-marker]:hidden">
          <span className="group-open/calendar:hidden">{copy.viewCalendar} ›</span>
          <span className="hidden group-open/calendar:inline">{copy.hideCalendar}</span>
        </summary>
        <div className="border-t border-line pt-2">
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
                          available.has(day)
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
      </details>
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
