import { ListingInfoIcon } from "@/components/listing-info-icon";

/**
 * The dates on an Explore card with their short notes behind them, all on one
 * line. Next to other cards a note without room is left out of sight, so the
 * price follows directly on every card. The post itself shows everything.
 */
export function CardDates({ children, notes = [], hint }: {
  children: React.ReactNode;
  notes?: (string | null | false | { text: string; wideOnly: boolean })[];
  hint?: string;
}) {
  return <p className="mt-1 flex items-start gap-1 text-sm text-petrol" data-card-slot="dates">
    <ListingInfoIcon name="dates" />
    <span className="min-w-0 flex-1 overflow-hidden" data-card-dates>
      <span className="-ml-3 flex flex-wrap items-baseline">
        <span className="pl-3" title={hint}>{hint && <span className="sr-only">{hint} </span>}{children}</span>
        {notes.map(note => {
          if (!note) return null;
          const { text, wideOnly } = typeof note === "string" ? { text: note, wideOnly: false } : note;
          return <span key={text} data-card-date-note
            className={`relative whitespace-nowrap pl-3 text-xs text-ink-muted before:absolute before:left-1 before:content-['·'] ${wideOnly ? "max-md:hidden" : ""}`}>{text}</span>;
        })}
      </span>
    </span>
  </p>;
}
