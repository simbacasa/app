import type { ReactNode } from "react";
import { ListingInfoIcon } from "@/components/listing-info-icon";
import { CardDates } from "./card-dates";
import { listingDetailCopy } from "@/lib/listing-detail-copy";
import { formatOpenEnded } from "@/lib/open-ended-availability";
import { HomeSwapIndicator } from "@/components/home-swap-indicator";
import { publishedSearchHomeTypes } from "@/lib/home-type-copy";
import Link from "next/link";
import { SaveButton } from "@/components/saved-posts";
import { savedPostKey } from "@/lib/saved-post-key";
import { PageLink } from "./page-navigation-loading";
import type { User } from "@/db/schema";
import { canSeeNames } from "@/lib/access";
import { formatFlexibleDuration } from "@/lib/flexible-search";
import { compactDateRange } from "@/lib/dates";
import { formatMoney } from "@/lib/pricing";
import { requestPeriods } from "@/lib/request-periods";
import { type HousingRequest, type listMemberSearches } from "@/lib/requests";
import { ProfileSticker } from "@/components/profile-sticker";
import { profileStickerFrame } from "./polaroid";
import { PreviewContactRow } from "@/components/member-contact-row";

type SearchMemberRow = Awaited<ReturnType<typeof listMemberSearches>>[number]["member"];
type SearchMember = Omit<SearchMemberRow, "profileSticker"> & Partial<Pick<SearchMemberRow, "profileSticker">>;

export function PersonRow({ request, member, viewer, href, locale = "en", match, homepage, discovery = false, previewOnly = false, approximateBudget, footer, onList = false }: {
  /** The budget in the currency the host asks for, such as "about £683". */
  approximateBudget?: string | null;
  request: Pick<HousingRequest, "id" | "city" | "areas" | "checkIn" | "checkOut" | "requestedPeriods" | "coveredPeriods" | "datesFlexible" | "roomType" | "maxBudgetCents" | "budgetPeriod" | "currency"> & Partial<Pick<HousingRequest, "swapListingId" | "flexibleDuration" | "openEndedMinimumNights">>;
  member: SearchMember;
  href?: string;
  locale?: "en" | "de";
  match?: React.ReactNode;
  discovery?: boolean;
  previewOnly?: boolean;
  /** On the member's saved list, so it can be taken off. Elsewhere a search is saved on its own page. */
  onList?: boolean;
  footer?: ReactNode;
} & ({ homepage: true; viewer: Parameters<typeof canSeeNames>[0] } | { homepage?: false; viewer: User | null })) {
  const de = locale === "de";
  const identity = canSeeNames(viewer) ? member : null;
  const name = identity?.name?.trim() || (de ? "Ein Mitglied" : "A member");
  const where = [...request.areas, request.city].filter(Boolean).join(", ");
  const [first, ...morePeriods] = requestPeriods(request);
  const unit = { night: "Nacht", week: "Woche", month: "Monat", total: "gesamt" };
  const budget = request.maxBudgetCents !== null && request.budgetPeriod
    ? `${formatMoney(request.maxBudgetCents, request.currency, request.budgetPeriod === "total", locale)}${request.budgetPeriod === "total" ? " " : " / "}${de ? unit[request.budgetPeriod] : request.budgetPeriod}`
    : null;
  const destination = href ?? `/requests/${request.id}${de ? "?lang=de" : ""}`;
  const lengths = [first, ...morePeriods].filter(Boolean).map(period => period.endDay - period.startDay);
  const shortest = Math.min(...lengths);
  const longest = Math.max(...lengths);
  const duration = shortest > 0 && longest > 0 && Number.isFinite(shortest)
    ? `${shortest === longest ? shortest : `${shortest}–${longest}`} ${de ? (longest === 1 ? "Nacht" : "Nächte") : (longest === 1 ? "night" : "nights")}`
    : null;
  const secondaryDates = request.flexibleDuration
    ? `${de ? "Gewünschter Aufenthalt" : "Desired stay"}: ${formatFlexibleDuration(request.flexibleDuration, locale)}`
    : [
    morePeriods.length > 0 ? `+${morePeriods.length} ${de ? (morePeriods.length === 1 ? "Alternative" : "Alternativen") : (morePeriods.length === 1 ? "alternative period" : "alternative periods")}` : null,
    duration,
    request.datesFlexible ? (de ? "Flexibler Einzug" : "Flexible move-in") : null,
  ].filter(Boolean).join(" · ");
  const shortNotes = request.flexibleDuration
    ? [`${de ? "für" : "for"} ${formatFlexibleDuration(request.flexibleDuration, locale)}`]
    : [
      morePeriods.length > 0 && `+${morePeriods.length} ${de ? "weitere" : "more"}`,
      request.datesFlexible && (de ? "flexibel" : "flexible"),
      // The dates already say it, so the number of nights only shows where there is room.
      duration !== null && { text: duration, wideOnly: true },
    ];
  const swap = identity && request.swapListingId != null ? <HomeSwapIndicator locale={locale} /> : null;
  const portrait = <ProfileSticker size={discovery ? "medium" : "full"} name={name} image={identity?.image} preferences={identity?.profileSticker}
    className={discovery ? undefined : "mx-auto max-w-40"} />;
  const headingClass = "public-card-title flex min-w-0 items-start gap-1 text-petrol-deep no-underline underline-offset-2";
  const description = publishedSearchHomeTypes[locale][request.roomType];
  return (
    <article data-discovery-card="search" data-listing-group={!previewOnly || undefined} className={`${profileStickerFrame} relative !pb-2 sm:!pb-2`}>
      {previewOnly ? <div data-postcard-sticker={discovery || undefined} className={discovery ? undefined : "px-2 pt-2"}>{portrait}</div>
        : <PageLink href={destination} prefetch={false} tabIndex={-1} data-listing-trigger data-listing-artwork data-sticker-artwork
          data-postcard-sticker={discovery || undefined} aria-label={`${description} · ${where}`}
          className={`block ${discovery ? "" : "px-2 pt-2"}`}>{portrait}</PageLink>}
      <div className="min-w-0" data-postcard-copy={discovery || undefined} data-seeker-copy>
        {previewOnly ? <p data-seeker-heading={!homepage || undefined} className={headingClass}><ListingInfoIcon name="home-type" /><span className="min-w-0">{description}</span></p> : (
          <div className="flex items-start justify-between gap-2">
            <PageLink prefetch={false} href={destination} data-listing-trigger data-listing-label
              data-seeker-heading={!homepage || undefined} className={headingClass}>
              <ListingInfoIcon name="home-type" /><span className="min-w-0">{description}</span>
              {homepage && where && <span className="sr-only"> · {where}</span>}
            </PageLink>
            {onList && <SaveButton post={savedPostKey("search", request.id)} />}
          </div>
        )}
        {where && <p className="mt-1 flex min-w-0 items-center gap-1 text-sm text-ink-muted" title={where}>
          <ListingInfoIcon name="location" /><span className="truncate">{where}</span>
        </p>}
        {homepage ? <>
          {request.checkOut === null && <p className="mt-1 flex items-start gap-1 text-sm text-petrol" data-card-slot="dates">
            <ListingInfoIcon name="dates" />
            <span>{formatOpenEnded(request.checkIn, request.openEndedMinimumNights, locale)}</span>
          </p>}
          {first && <p className="mt-1 flex items-start gap-1 text-sm text-petrol" data-card-slot="dates">
            <ListingInfoIcon name="dates" />
            <span>{compactDateRange(first.startDay, first.endDay, locale)}
              {secondaryDates && <span className={discovery ? "block text-xs text-ink-muted" : undefined}>
                {discovery ? "" : " · "}{secondaryDates}
              </span>}
            </span>
          </p>}
        </> : <>
          {request.checkOut === null && <CardDates notes={[request.openEndedMinimumNights ? listingDetailCopy[locale].nightsOrMore(request.openEndedMinimumNights) : null]}>
            {formatOpenEnded(request.checkIn, null, locale)}
          </CardDates>}
          {first && <CardDates notes={shortNotes}>{compactDateRange(first.startDay, first.endDay, locale)}</CardDates>}
        </>}
        {homepage ? swap && <div className="mt-1">{swap}</div> : <div data-card-slot="swap">{swap}</div>}
        {budget ? <p className="mt-1 flex items-start gap-1 text-sm font-semibold monetary-amount text-ink" data-card-slot="budget">
          <ListingInfoIcon name="money" />
          <span className="min-w-0">{de ? "Bis" : "Up to"} {budget}{approximateBudget && <span className="font-normal text-ink-muted"> ({approximateBudget})</span>}</span>
        </p>
          : !homepage && <p className="mt-1 text-sm" data-card-slot="budget" />}
        {!homepage && <div className="relative z-10" data-seeker-tools data-card-slot="match">{match}</div>}
        {!homepage && !previewOnly && <div className="relative z-10 self-start empty:hidden" data-seeker-tools data-seeker-contact>
          <PreviewContactRow actionsOnly compact kind="search" listingId={request.id} member={member} viewer={viewer} locale={locale} />
        </div>}
      </div>
      {discovery && footer && <div className="relative z-10 empty:hidden" data-postcard-tools>{footer}</div>}
    </article>
  );
}
