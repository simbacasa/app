import Link from "next/link";
import type { User } from "@/db/schema";
import { canSeeNames } from "@/lib/access";
import { compactDateRange } from "@/lib/dates";
import { formatMoney } from "@/lib/pricing";
import { requestPeriods } from "@/lib/request-periods";
import { type HousingRequest, type listMemberSearches } from "@/lib/requests";
import { Avatar } from "@/components/avatar";
import { PreviewContactRow } from "@/components/member-contact-row";
import { VerifiedMark } from "@/components/brand/trust";
import { Icon } from "@/components/v3/kit";
import { cardPhotoFrame, polaroidGridCard } from "./polaroid";

type SearchMember = Awaited<ReturnType<typeof listMemberSearches>>[number]["member"];

const descriptions = {
  en: { shared: "Looking for a room", whole_flat: "Looking for an entire home", either: "Looking for a room or entire home" },
  de: { shared: "Sucht ein Zimmer", whole_flat: "Sucht eine ganze Unterkunft", either: "Sucht ein Zimmer oder eine ganze Unterkunft" },
};

export function PersonRow({ request, member, viewer, href, locale = "en", match, homepage, discovery = false, verified = false }: {
  request: Pick<HousingRequest, "id" | "city" | "areas" | "checkIn" | "checkOut" | "requestedPeriods" | "coveredPeriods" | "datesFlexible" | "roomType" | "maxBudgetCents" | "budgetPeriod" | "currency">;
  member: SearchMember;
  href?: string;
  locale?: "en" | "de";
  match?: React.ReactNode;
  verified?: boolean;
  discovery?: boolean;
} & ({ homepage: true; viewer: Parameters<typeof canSeeNames>[0] } | { homepage?: false; viewer: User | null })) {
  const de = locale === "de";
  const identity = canSeeNames(viewer) ? member : null;
  const name = identity?.name?.trim().split(/\s+/)[0] || (de ? "Ein Mitglied" : "A member");
  const where = [...request.areas, request.city].filter(Boolean).join(", ");
  const [first, ...morePeriods] = requestPeriods(request);
  const unit = { night: "Nacht", week: "Woche", month: "Monat", total: "gesamt" };
  const budget = request.maxBudgetCents !== null && request.budgetPeriod
    ? `${formatMoney(request.maxBudgetCents, request.currency)}${request.budgetPeriod === "total" ? " " : " / "}${de ? unit[request.budgetPeriod] : request.budgetPeriod}`
    : null;
  const destination = href ?? `/requests/${request.id}${de ? "?lang=de" : ""}`;
  const lengths = [first, ...morePeriods].filter(Boolean).map(period => period.endDay - period.startDay);
  const shortest = Math.min(...lengths);
  const longest = Math.max(...lengths);
  const duration = shortest > 0 && longest > 0 && Number.isFinite(shortest)
    ? `${shortest === longest ? shortest : `${shortest}–${longest}`} ${de ? (longest === 1 ? "Nacht" : "Nächte") : (longest === 1 ? "night" : "nights")}`
    : null;
  const portrait = (
    <span className={`relative block aspect-square w-full overflow-hidden bg-[#EEE9DF]`}>
      <Avatar name={identity?.name ?? null} image={identity?.image ?? null} size="fill" />
    </span>
  );
  const headingClass = "public-card-title text-[#99613D]";
  const description = descriptions[locale][request.roomType];
  return (
    <article data-discovery-card="search" className={`${polaroidGridCard} relative !pb-2 sm:!pb-2`}>
      {identity && !homepage ? <Link href={`/members/${identity.id}`} aria-label={name} className={`relative z-10 block ${cardPhotoFrame}`}>{portrait}</Link>
        : <div className={cardPhotoFrame}>{portrait}</div>}
      <div className={discovery ? "min-w-0 self-center" : "contents"} data-postcard-copy={discovery || undefined}>
        <div className="pt-2">
          {homepage ? <Link href={destination} className={`${headingClass} after:absolute after:inset-0 hover:underline focus-visible:underline`}>{name}
            <span className="sr-only"> · {description}{where ? ` · ${where}` : ""}</span>
          </Link> : <p className={headingClass}>{name}</p>}
        </div>
        {homepage ? <p className="mt-2 text-sm font-semibold text-petrol">{description}</p> : (
          <Link href={destination} className="mt-2 line-clamp-2 text-sm font-semibold text-petrol after:absolute after:inset-0 hover:underline focus-visible:underline">
            {description}
          </Link>
        )}
        {where && <p className="mt-1 truncate text-sm text-ink-muted" title={where}>{where}</p>}
        {first && <p className="mt-1 flex items-start gap-1 text-sm text-petrol">
          <Icon name="calendar" className="mt-0.5 size-4 shrink-0" />
          <span>{compactDateRange(first.startDay, first.endDay, locale)}
            {morePeriods.length > 0 && <> · +{morePeriods.length} {de ? "weitere" : "more"}</>}
            {duration && <> · {duration}</>}
            {request.datesFlexible && <> · {de ? "Flexibler Einzug" : "Flexible move-in"}</>}
          </span>
        </p>}
        {budget && <p className="mt-1 text-sm font-semibold text-ink">{de ? "Bis" : "Up to"} {budget}</p>}
        {(discovery || (verified && identity?.idChecked)) && <div data-postcard-meta={discovery || undefined}
          className={discovery ? "mt-2 flex flex-wrap items-center gap-x-3 gap-y-1" : undefined}>
          {verified && identity?.idChecked && <VerifiedMark className={discovery ? "" : "mt-2"} label={de ? "Verifiziert" : "Verified member"} />}
          {discovery && <Link href={destination} className="relative z-10 inline-flex min-h-11 items-center self-start v6-link font-retro">
            {de ? "Gesuch ansehen ›" : "View search ›"}
          </Link>}
        </div>}
      </div>
      {!homepage && match && <div className="relative z-10 mt-1">{match}</div>}
      {!homepage && <div className="relative z-10 mt-auto self-start empty:hidden [&:not(:empty)]:pt-1">
        <PreviewContactRow actionsOnly kind="search" listingId={request.id} member={member} viewer={viewer} locale={locale} />
      </div>}
    </article>
  );
}
