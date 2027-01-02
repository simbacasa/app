import type { ReactNode } from "react";
import { CardDisk } from "@/components/saved-posts";
import { savedPostKey } from "@/lib/saved-post-key";
import { ListingInfoIcon } from "@/components/listing-info-icon";
import { CardDates } from "./card-dates";
import { listingDetailCopy } from "@/lib/listing-detail-copy";
import { formatOpenEnded } from "@/lib/open-ended-availability";
import { HomeSwapIndicator } from "@/components/home-swap-indicator";
import { publishedSearchHomeTypes, searchCardTitle } from "@/lib/home-type-copy";
import Link from "next/link";
import { PageLink } from "./page-navigation-loading";
import type { User } from "@/db/schema";
import { canSeeNames } from "@/lib/access";
import { formatFlexibleDuration } from "@/lib/flexible-search";
import { shortDay } from "@/lib/dates";
import { ShortPeriods } from "@/components/short-periods";
import { formatMoney } from "@/lib/pricing";
import { requestPeriods } from "@/lib/request-periods";
import { type HousingRequest, type listMemberSearches } from "@/lib/requests";
import { ProfileSticker } from "@/components/profile-sticker";
import { profileStickerFrame } from "./polaroid";
import { PreviewContactRow } from "@/components/member-contact-row";

type SearchMemberRow = Awaited<ReturnType<typeof listMemberSearches>>[number]["member"];
type SearchMember = Omit<SearchMemberRow, "profileSticker"> & Partial<Pick<SearchMemberRow, "profileSticker">>;

export function PersonRow({ request, member, viewer, href, locale = "en", match, homepage, discovery = false, previewOnly = false, approximateBudget, footer }: {
  /** The budget in the currency the host asks for, such as "about £683". */
  approximateBudget?: string | null;
  request: Pick<HousingRequest, "id" | "city" | "areas" | "checkIn" | "checkOut" | "requestedPeriods" | "coveredPeriods" | "datesFlexible" | "roomType" | "maxBudgetCents" | "budgetPeriod" | "currency"> & Partial<Pick<HousingRequest, "title" | "swapListingId" | "flexibleDuration" | "openEndedMinimumNights">>;
  member: SearchMember;
  href?: string;
  locale?: "en" | "de";
  match?: React.ReactNode;
  discovery?: boolean;
  previewOnly?: boolean;
  footer?: ReactNode;
} & ({ homepage: true; viewer: Parameters<typeof canSeeNames>[0] } | { homepage?: false; viewer: User | null })) {
  const de = locale === "de";
  const identity = canSeeNames(viewer) ? member : null;
  const name = identity?.name?.trim() || (de ? "Ein Mitglied" : "A member");
  const ownTitle = identity && request.title?.trim();
  // The automatic title names the city and the kind of home, so the lines below don't repeat them.
  const areas = request.areas.join(", ");
  const where = ownTitle ? [request.city, areas].filter(Boolean).join(", ") : areas || (de ? "Gegend egal" : "Open to any area");
  const periods = requestPeriods(request);
  const unit = { night: "Nacht", week: "Woche", month: "Monat", total: "gesamt" };
  const budget = request.maxBudgetCents !== null && request.budgetPeriod
    ? `${formatMoney(request.maxBudgetCents, request.currency, request.budgetPeriod === "total", locale)}${request.budgetPeriod === "total" ? " " : " / "}${de ? unit[request.budgetPeriod] : request.budgetPeriod}`
    : null;
  const destination = href ?? `/requests/${request.id}${de ? "?lang=de" : ""}`;
  const lengths = periods.map(period => period.endDay - period.startDay);
  const shortest = Math.min(...lengths);
  const longest = Math.max(...lengths);
  const duration = shortest > 0 && longest > 0 && Number.isFinite(shortest)
    ? `${shortest === longest ? shortest : `${shortest}–${longest}`} ${de ? (longest === 1 ? "Nacht" : "Nächte") : (longest === 1 ? "night" : "nights")}`
    : null;
  const secondaryDates = request.flexibleDuration
    ? `${de ? "Gewünschter Aufenthalt" : "Desired stay"}: ${formatFlexibleDuration(request.flexibleDuration, locale)}`
    : [
    duration,
    request.datesFlexible ? (de ? "Flexibler Einzug" : "Flexible move-in") : null,
  ].filter(Boolean).join(" · ");
  const shortNotes = request.flexibleDuration
    ? [`${de ? "für" : "for"} ${formatFlexibleDuration(request.flexibleDuration, locale)}`]
    : [
      request.datesFlexible && (de ? "flexibel" : "flexible"),
      // The dates already say it, so the number of nights only shows where there is room.
      duration !== null && { text: duration, wideOnly: true },
    ];
  const swap = identity && request.swapListingId != null ? <HomeSwapIndicator locale={locale} /> : null;
  const portrait = <ProfileSticker size={discovery ? "medium" : "full"} name={name} image={identity?.image} preferences={identity?.profileSticker}
    className={discovery ? undefined : "mx-auto max-w-40"} />;
  const headingClass = "public-card-title block min-w-0 text-petrol-deep no-underline underline-offset-2";
  const title = ownTitle || searchCardTitle(request.roomType, request.city, locale);
  return (
    <article data-discovery-card="search" data-listing-group={!previewOnly || undefined} className={`${profileStickerFrame} relative !pb-2 sm:!pb-2`}>
      {previewOnly ? <div data-postcard-sticker={discovery || undefined} className={discovery ? undefined : "px-2 pt-2"}>{portrait}</div>
        : <PageLink href={destination} prefetch={false} tabIndex={-1} data-listing-trigger data-listing-artwork data-sticker-artwork
          data-postcard-sticker={discovery || undefined} aria-label={title}
          className={`block ${discovery ? "" : "px-2 pt-2"}`}>{portrait}</PageLink>}
      <div className="min-w-0" data-postcard-copy={discovery || undefined} data-seeker-copy>
        {previewOnly ? <p data-seeker-heading={!homepage || undefined} className={headingClass}>{title}</p> : (
          <PageLink prefetch={false} href={destination} data-listing-trigger data-listing-label
            data-seeker-heading={!homepage || undefined} className={headingClass}>
            {title}
          </PageLink>
        )}
        <p className="mt-1 flex min-w-0 items-center gap-1 text-sm text-ink-muted" data-place={request.areas.length ? "areas" : "city"} title={where}>
          <ListingInfoIcon name="location" /><span className="truncate">{ownTitle && areas ? <><span data-city>{request.city}, </span>{areas}</> : where}</span>
        </p>
        {ownTitle && <p className="mt-1 flex min-w-0 items-center gap-1 text-sm text-ink-muted" data-card-slot="type">
          <ListingInfoIcon name="home-type" /><span className="min-w-0">{publishedSearchHomeTypes[locale][request.roomType]}</span>
        </p>}
        {homepage && !discovery ? <>
          {request.checkOut === null && <p className="mt-1 flex items-start gap-1 text-sm text-petrol" data-card-slot="dates">
            <ListingInfoIcon name="dates" />
            <span>{formatOpenEnded(request.checkIn, request.openEndedMinimumNights, locale, shortDay)}</span>
          </p>}
          {periods.length > 0 && <p className="mt-1 flex items-start gap-1 text-sm text-petrol" data-card-slot="dates">
            <ListingInfoIcon name="dates" />
            <span><ShortPeriods periods={periods} locale={locale} />{secondaryDates && <span> · {secondaryDates}</span>}</span>
          </p>}
        </> : <>
          {request.checkOut === null && <CardDates notes={[request.openEndedMinimumNights ? listingDetailCopy[locale].nightsOrMore(request.openEndedMinimumNights) : null]}>
            {formatOpenEnded(request.checkIn, null, locale, shortDay)}
          </CardDates>}
          {periods.length > 0 && <CardDates notes={shortNotes}><ShortPeriods fitted periods={periods} locale={locale} /></CardDates>}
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
      <CardDisk post={savedPostKey("search", request.id)} />
    </article>
  );
}
