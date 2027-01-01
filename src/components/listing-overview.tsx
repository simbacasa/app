import { ListingFactIcon, type ListingFactIconName } from "@/components/listing-info-icon";
import type { ReactNode } from "react";
import { WindowTitleBar } from "@/components/v6/window-title-bar";
import { listingDetailCopy, type ListingLocale } from "@/lib/listing-detail-copy";

/** One line each. `label` says what the text is about, for screen readers. */
export type OverviewFact = { icon: ListingFactIconName; text: string; label?: string };

export function ListingOverview({ kind, facts, locale, children }: {
  kind: "offer" | "search";
  facts: OverviewFact[];
  locale: ListingLocale;
  children?: ReactNode;
}) {
  const copy = listingDetailCopy[locale];
  return (
    <section aria-labelledby="listing-overview" className="mt-6 min-w-0">
      <h2 id="listing-overview" className="v6-h2">{copy.overview}</h2>
      <div className="mt-2 border border-petrol bg-[#FFFCF6] shadow-[2px_2px_0_var(--color-line-strong)]">
        <WindowTitleBar label={kind === "offer" ? copy.homeDetails : copy.searchCriteria} />
        <div className="p-3 sm:p-4">
          <ListingFacts facts={facts} />
          {children && <div className="mt-3 border-t border-line pt-3">{children}</div>}
        </div>
      </div>
    </section>
  );
}

/** Two columns. A detail too long for its half takes the whole row instead of a second line. */
export function ListingFacts({ facts }: { facts: OverviewFact[] }) {
  return (
    <ul role="list" className="flex flex-wrap gap-x-3 gap-y-2 text-sm leading-6">
      {facts.map(({ icon, label, text }) => (
        <li key={label ?? text} className="flex min-w-[calc(50%-0.375rem)] max-w-full items-start gap-2">
          <span className="flex h-6 w-6 shrink-0 items-center justify-center">{icon !== "text-only" && <ListingFactIcon name={icon} />}</span>
          <span className="min-w-0 [overflow-wrap:anywhere]">
            {label && <span className="sr-only">{label} </span>}
            {text}
          </span>
        </li>
      ))}
    </ul>
  );
}

export function ListingStory({ kind, locale, children }: {
  kind: "offer" | "search";
  locale: ListingLocale;
  children: string;
}) {
  return (
    <section className="mt-6 max-w-prose">
      <h2 className="v6-h2 [overflow-wrap:anywhere]">{listingDetailCopy[locale].story[kind]}</h2>
      <p className="mt-2 whitespace-pre-wrap leading-relaxed text-ink-soft [overflow-wrap:anywhere]">{children}</p>
    </section>
  );
}
