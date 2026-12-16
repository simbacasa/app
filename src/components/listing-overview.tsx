import { PixelIcon } from "@/components/brand/v2/analog";
import type { ReactNode } from "react";
import { Icon, type IconName } from "@/components/v3/kit";
import { WindowTitleBar } from "@/components/v6/window-title-bar";
import { listingDetailCopy, type ListingLocale } from "@/lib/listing-detail-copy";

export type OverviewFact = { icon: IconName | "pixel-house"; text: string; label?: string };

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

export function ListingFacts({ facts }: { facts: OverviewFact[] }) {
  return (
    <ul role="list" className="grid grid-cols-2 gap-x-3 gap-y-2.5 text-sm sm:gap-x-5">
      {facts.map(({ icon, label, text }) => (
        <li key={label ?? text} className="flex min-w-0 items-start gap-1.5">
          {icon === "pixel-house" ? <PixelIcon name="house" size={16} className="mt-0.5 size-4 text-petrol" /> : <Icon name={icon} className="mt-0.5 size-4 text-petrol" />}
          <span className="min-w-0 [overflow-wrap:anywhere]">
            {label && <span className="block text-xs leading-tight text-ink-muted">{label}</span>}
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
