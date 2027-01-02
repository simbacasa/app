import { TermsGroup } from "@/components/terms-group";
import styles from "@/components/listing-spread.module.css";
import calendarStyles from "./availability-calendar.module.css";
import { formatOpenEnded } from "@/lib/open-ended-availability";
import { AvailabilityDialog } from "@/components/availability-dialog";
import { availabilityOverview } from "@/lib/availability-overview";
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
  stayLength,
}: {
  blocks: Block[];
  flexibleDays: number[];
  openEndedStartDay?: number | null;
  minimumNights?: number | null;
  locale?: ListingLocale;
  /** How long a stay can be, such as "At least 7 nights". */
  stayLength?: string | null;
}) {
  const copy = listingDetailCopy[locale];
  const today = todayInBerlin();
  const remaining = blocks.filter((block) => block.endDay > today);
  const { available, flexible, ranges, months } = availabilityOverview(remaining, flexibleDays);
  const open = openEndedStartDay != null;
  if (!ranges.length && !open) return <TermsGroup icon="dates"><p className={styles.termsNote}>{copy.noDates}</p></TermsGroup>;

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
          <p className="v6-h3 mb-2 flex min-h-11 items-center text-petrol">{g.label}</p>
          <div className={calendarStyles.days}>
            {g.weekdays.map((d, i) => <span key={i} className={calendarStyles.weekday}>{d}</span>)}
            {g.days.map((day, i) => {
              if (day === null) return <span key={i} />;
              const free = available.has(day) || open && day >= Math.max(openEndedStartDay, today);
              const look = !free ? "" : flexible.has(day) ? calendarStyles.maybe : calendarStyles.free;
              return <span key={i} className={`${calendarStyles.day} ${look}`} title={free && flexible.has(day) ? copy.maybeHint : undefined}>
                {new Date(fromDayNumber(day) + "T00:00:00Z").getUTCDate()}
              </span>;
            })}
          </div>
        </div>
      ))} />

    <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-sm">
      <Key className={calendarStyles.free} label={copy.availableKey} />
      {ranges.some(({ maybe }) => maybe) && <Key className={calendarStyles.maybe} label={copy.maybeKey} />}
    </div>
  </div>
  );

  const [openFrom, ...openNotes] = open ? formatOpenEnded(openEndedStartDay, stayLength ? null : minimumNights, locale).split(" · ") : [];

  return (
    <TermsGroup icon="dates">
      <p className="sr-only" id="listing-available-dates">{copy.available}{!open && ` · ${rentalDateHint[locale]}`}</p>
      <ul aria-labelledby="listing-available-dates">
        {open && <li>
          <span className={`block ${styles.termsMain}`}>{openFrom}</span>
          <span className={`block ${styles.termsNote}`}>{openNotes.join(" · ")}</span>
        </li>}
        {remaining.map(({ startDay, endDay }) => {
          const tentative = flexibleDays.some(day => day >= Math.max(startDay, today) && day < endDay);
          return <li key={startDay}>
            <span className={`block ${styles.termsMain}`}>{rentalDateRange(startDay, endDay, locale)}</span>
            {tentative && <span className={`block ${styles.termsNote}`}>{locale === "de" ? "Teils nach Absprache" : "Some dates by agreement"}</span>}
          </li>;
        })}
      </ul>
      {stayLength && <p className={`${styles.termsNote} mt-1.5`}>{stayLength}</p>}
      {/* The link keeps its full tap height without leaving a bigger gap than the other parts. */}
      <div className="-mb-2.5 -mt-0.5"><AvailabilityDialog label={copy.viewCalendar} title={copy.calendarTitle} wide={grids.length > 1}>{calendar}</AvailabilityDialog></div>
    </TermsGroup>
  );
}

function Key({ className, label }: { className: string; label: string }) {
  return (
    <span className="flex items-center gap-2">
      <span className={`${calendarStyles.key} ${className}`} aria-hidden />
      {label}
    </span>
  );
}
