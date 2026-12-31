import { amenityFactIcons, ListingInfoIcon } from "@/components/listing-info-icon";
import { joinSwapPlaces, splitSwapPlaces } from "@/lib/swap-places";
import { PostUnavailable } from "@/components/post-unavailable";
import { OfferPhotoEditor } from "@/components/offer-photo-editor";
import { PostEditLink } from "@/components/post-edit-link";
import { postEditorHref } from "@/lib/my-posts-navigation";
import { IllustratedHomeOffer } from "@/components/illustrated-home-offer";
import { ShareOwnPost, SharePost } from "@/components/post-sharing";
import { activeSharedPostOwner, shareablePosts, sharedPostPath } from "@/lib/shared-posts";
import { advertisedPrice, approximatePrices } from "@/lib/accommodation-cost";
import { convertIndicative, searchCurrencyFor, type SearchCurrency } from "@/lib/exchange-rates";
import { todayInBerlin as rateDate } from "@/lib/dates";
import { exchangeRateSnapshot } from "@/lib/frankfurter-rates";
import { swapListingIds } from "@/lib/swap";
import { HomeSwapIndicator } from "@/components/home-swap-indicator";
import { HiddenPostNotice } from "@/components/hidden-post-notice";
import { countryName } from "@/lib/explore-locations";
import { experienceCounts } from "@/components/experience-breakdown";
import { OfferExperiences } from "@/components/offer-experiences";
import { ExperienceStories } from "@/components/experience-stories";
import { completedExperienceCount, publishedExperiences } from "@/lib/home-sharing-experiences";
import { Suspense } from "react";
import { utilityLabels } from "@/lib/utilities";
import { amenityLabels, coverPosition, retainedHomeFeatures, type HomeAmenity } from "@/lib/property-details";
import { and, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { listings, users } from "@/db/schema";
import { approvedPostOwner, liveOfferFilter } from "@/lib/post-discovery";
import { hasAcceptedOnboarding } from "@/lib/onboarding-progress";
import { requireNotBlocked, requireVerifiedMarketplace, canSeeNames, withoutIdentity } from "@/lib/access";
import { MembershipEndedNotice } from "@/components/membership-ended-notice";
import { NavTab } from "@/components/v6/nav-tab";
import { BesideTitle, SaveButton, SavedPosts } from "@/components/saved-posts";
import { savedPostKey } from "@/lib/saved-post-key";
import { savedKeys } from "@/lib/saved-posts";
import { BackLink } from "@/components/v6/back-link";
import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { Moment } from "@/components/v6/moment";
import { getListing, type FullListing } from "@/lib/listings";
import { currentUser, isMember } from "@/lib/session";
import { photoUrl } from "@/lib/photos";
import { PhotoCarousel } from "@/components/photo-carousel";
import { listingDetailCopy, listingDetailRate, listingStayLength } from "@/lib/listing-detail-copy";
import { ListingFacts, ListingStory, type OverviewFact } from "@/components/listing-overview";
import { mandatoryCostDetails } from "@/lib/utilities";
import { addressRegistrationLabel, addressRegistrationStatus } from "@/lib/address-registration";
import { formatFixedStayPrice, formatMoney, quotedRates } from "@/lib/pricing";
import { AvailabilityCalendar } from "@/components/availability-calendar";
import { OfferStickySidebar } from "@/components/offer-sticky-sidebar";
import { ContactReveal } from "@/components/contact-reveal";
import { ReportButton } from "@/components/report-button";
import { ListingMapPanel } from "@/components/listing-map-panel";
import { ListingContactSection } from "@/components/listing-contact-section";
import { contactAvailableSql } from "@/lib/contact";
import { JumpLink } from "@/components/jump-link";
import { offerPublicArea } from "@/lib/offer-public-area";
import { withMyPostsOrigin } from "@/lib/my-posts-navigation";
import { WhosLooking } from "@/components/whos-looking";
import { matchLevel } from "@/lib/match-level";
import { FitMeter, FitReasons } from "@/components/listing-card";
import { bestHomeFit, homeFit, wantsFromSearchUrl, type DetailFit } from "@/lib/detail-fit";
import { approximatePin } from "@/lib/visibility";
import { getRequestsBySeeker, isActiveRequest } from "@/lib/requests";
import { formatRange, rentalDateRange } from "@/lib/dates";
import styles from "@/components/listing-spread.module.css";

export const dynamic = "force-dynamic";

export default async function ListingPage({ params, searchParams }: {
  params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const id = Number((await params).id);
  const { posted, fromSearch, lang, from } = await searchParams;
  const locale: "en" | "de" = lang === "de" ? "de" : "en";
  const de = locale === "de";
  const justPosted = posted === "1";
  const searchUrl = typeof fromSearch === "string" && fromSearch.startsWith("/search?") ? fromSearch : null;
  if (!Number.isInteger(id)) notFound();

  const viewer = await currentUser();
  if (!viewer) redirect(`/sign-in?${new URLSearchParams({ next: withMyPostsOrigin(`/listing/${id}`, from) })}`);
  requireNotBlocked(viewer, withMyPostsOrigin(`/listing/${id}`, from), de);
  requireVerifiedMarketplace(viewer, withMyPostsOrigin(`/listing/${id}`, from), locale === "de");
  const listing = await getListing(id);
  if (!listing || listing.status === "draft") return <PostUnavailable kind="offer" />;

  const isOwner = viewer?.id === listing.hostId;
  if (!isOwner && listing.status === "hidden") return <PostUnavailable kind="offer" />;
  const [eligibleOwner] = await getDb().select({ availableOnTelegram: contactAvailableSql(), profileSticker: users.profileSticker }).from(users)
    .where(and(eq(users.id, listing.hostId), approvedPostOwner())).limit(1);
  if (!eligibleOwner && !isOwner) return <PostUnavailable kind="offer" />;
  const [live] = !isOwner ? await getDb().select({ id: listings.id }).from(listings)
    .innerJoin(users, eq(listings.hostId, users.id)).where(and(eq(listings.id, id), liveOfferFilter())).limit(1) : [];
  // Paused (availability not confirmed, or membership ran out): only its owner sees it.
  if (!isOwner && !live) return <PostUnavailable kind="offer" />;
  // Signed-in people see the whole post (never the street address); who's
  // hosting, contacting them and their member page are for members.
  const member = isOwner || canSeeNames(viewer);
  if (!member) listing.host = withoutIdentity(listing.host);
  const showExperiences = viewer.memberStatus === "member";
  const [reviews, experienceCount] = showExperiences ? await Promise.all([
    publishedExperiences(listing.hostId, listing.id),
    completedExperienceCount(listing.hostId),
  ]) : [[], 0] as const;
  const hostName = listing.host.name?.trim().split(/\s+/)[0] || "this member";
  const experiences = reviews.length > 0 && (
    <OfferExperiences counts={experienceCounts(reviews)} hostName={hostName}>
      <ExperienceStories reviews={reviews} name={hostName} atThisHome showAll />
    </OfferExperiences>
  );
  const shareable = !isOwner && Boolean(await activeSharedPostOwner("offer", id));
  const ownSharing = isOwner ? (await shareablePosts([id], [])).offer.get(id) : undefined;
  const photos = viewer ? listing.photoKeys : listing.photoKeys.slice(0, 1);

  // How well it fits the search you came from, or else your own search post here.
  let fit: { fit: DetailFit; against: string; filters?: boolean } | null = null;
  let searchCurrency: SearchCurrency | null = null;
  if (!isOwner && live) {
    const fromUrl = wantsFromSearchUrl(searchUrl);
    if (fromUrl) {
      const differentCurrency = fromUrl.budgetCurrency && fromUrl.budgetCurrency !== listing.currency;
      const rates = differentCurrency && fromUrl.budgetCents !== null ? await exchangeRateSnapshot() : null;
      searchCurrency = searchCurrencyFor(listing.currency, fromUrl.budgetCurrency, rates, rateDate());
      const converted = differentCurrency && fromUrl.budgetCents !== null
        ? convertIndicative(fromUrl.budgetCents, fromUrl.budgetCurrency!, listing.currency, rates, rateDate())
        : fromUrl.budgetCents;
      const f = homeFit(listing, { ...fromUrl, budgetCents: converted ?? null,
        budgetCurrencyUnknown: converted === undefined }, locale);
      if (f && differentCurrency && converted !== undefined && converted !== null && f.reasons.length) {
        f.reasons.push(de ? "Währungsumrechnung ist ungefähr." : "Currency conversion is approximate.");
      }
      if (f) fit = { fit: f, against: `${de ? "Verglichen mit deiner Suche" : fromUrl.browsingCriteria ? "Compared with your Explore filters" : "Compared with the search you came from"}, ${formatRange(fromUrl.checkIn, fromUrl.checkOut, locale)}`, filters: fromUrl.browsingCriteria };
    } else if (viewer.idCheckStatus === "verified") {
      const searches = (await getRequestsBySeeker(viewer.id).catch(() => [])).filter(isActiveRequest);
      const rates = searches.some(search => search.maxBudgetCents !== null && search.currency !== listing.currency)
        ? await exchangeRateSnapshot() : null;
      const best = bestHomeFit(approximatePin(listing), searches, locale, rates);
      if (best) fit = { fit: best.fit, against: best.label };
    }
  }

  const showSwap = Boolean(member && (listing.swapDestination || (await swapListingIds([listing.id]).catch(() => new Set<number>())).has(listing.id)));
  const rates = quotedRates(listing);
  const advertised = advertisedPrice(listing, listing.currency, locale, true);
  const copy = listingDetailCopy[locale];
  const homeType = copy.roomTypes[listing.roomType];
  const details = listing.propertyDetails;
  const amenityNames: Record<HomeAmenity, string> = de ? {
    wifi: "WLAN", workspace: "Arbeitsplatz", elevator: "Aufzug", stepFreeEntrance: "Stufenloser Eingang",
    balcony: "Balkon", bathtub: "Badewanne", washer: "Waschmaschine", dishwasher: "Geschirrspüler", terrace: "Terrasse", garden: "Gartenzugang",
  } : amenityLabels;
  const registration = addressRegistrationStatus(listing.anmeldung, details);
  const facts: OverviewFact[] = [
    ...(listing.maxGuests !== null ? [{ icon: "capacity" as const, label: copy.sleepsHint, text: copy.sleeps(listing.maxGuests) }] : []),
    ...(listing.country === "DE" && registration !== "unspecified"
      ? [{ icon: "document" as const, text: addressRegistrationLabel(registration, locale) }] : []),
  ];
  if (details?.petPolicy === "by_agreement") {
    facts.push({ icon: "paw", text: de ? "Haustiere nach Absprache" : "Pets by agreement" });
  } else if (details?.petPolicy === "not_allowed") {
    facts.push({ icon: "paw", text: de ? "Keine Haustiere erlaubt" : "Pets not allowed" });
  } else if (listing.petsAllowed || details?.petPolicy === "welcome") {
    facts.push({ icon: "paw", text: copy.pets });
  }
  if (listing.flintaOnly) facts.push({ icon: "text-only", text: "FLINTA*" });

  if (details) {
    if (details.sizeSqm != null) facts.push({ icon: "floor-plan", text: `${details.sizeSqm} m²` });
    if (details.bedrooms != null) facts.push({ icon: "bedrooms", text: `${details.bedrooms} ${de ? "Schlafzimmer" : details.bedrooms === 1 ? "bedroom" : "bedrooms"}` });
    if (details.furnishing) facts.push({ icon: "armchair", text: de ? {
      Furnished: "Möbliert", "Partly furnished": "Teilmöbliert", Unfurnished: "Unmöbliert",
    }[details.furnishing] : details.furnishing });
    if (details.smoking) facts.push({ icon: details.smoking === "Not allowed" ? "smoke-free" : "smoking", text: copy.smoking[details.smoking] });
    if (details.floor) facts.push({ icon: "floor-level", label: de ? "Etage" : "Floor", text: copy.floor(details.floor) });
    for (const key of retainedHomeFeatures) {
      if (details.amenities.includes(key)) facts.push({ icon: amenityFactIcons[key], text: amenityNames[key] });
    }
    if (details.amenities.includes("accessibleEntrance")) facts.push({ icon: amenityFactIcons.accessibleEntrance, text: de ? "Barrierefreier Eingang" : amenityLabels.accessibleEntrance });
  }

  // Short details pair up in two columns. The long ones follow, each on its own row.
  const isLong = (fact: OverviewFact) => fact.text.length > 17;
  const orderedFacts: OverviewFact[] = [
    ...(listing.roomType === "shared" && listing.flatmateCount ? [{ icon: "people" as const, text: copy.flatmates(listing.flatmateCount) }] : []),
    ...facts.filter(fact => !isLong(fact)), ...facts.filter(isLong),
  ];

  const hasSharedLiving = listing.roomType === "shared" && Boolean(details?.sharedLiving);
  const sameAvailability = (checkIn: number, checkOut: number) => listing.openEndedStartDay == null
    && listing.blocks.some(block => block.startDay === checkIn && block.endDay === checkOut);
  const fixed = listing.fixedStayPrice;
  const nightLabel = (nights: number) => `${nights} ${de ? nights === 1 ? "Nacht" : "Nächte" : nights === 1 ? "night" : "nights"}`;
  const displayedRent = fixed
    ? [advertised.text.split(" · ")[0], nightLabel(fixed.endDay - fixed.startDay)].join(" · ")
    : advertised.text.replaceAll(" / ", de ? " pro " : " per ");
  const approximate = approximatePrices(listing, searchCurrency, locale, true);
  const match = fit?.fit.stay;
  const matchDatesAlreadyShown = match && sameAvailability(match.checkIn, match.checkOut);
  const matchTotalAlreadyShown = match && fixed && fixed.startDay === match.checkIn && fixed.endDay === match.checkOut;

  const contactProps = {
    listingId: listing.id,
    contactName: member ? listing.host.name : null,
    signedIn: Boolean(viewer),
    member: viewer ? isMember(viewer) : false,
    onboardingAccepted: viewer ? hasAcceptedOnboarding(viewer) : false,
    idCheckStatus: viewer?.idCheckStatus ?? "none",
    locale,
  };

  const price = (
    <>
      {displayedRent && <div className="space-y-0.5">
        {(fixed ? [displayedRent] : displayedRent.split(" · ")).map((rate, index) => {
          const separator = fixed ? (de ? " insgesamt" : " total") : de ? " pro " : " per ";
          const boundary = rate.indexOf(separator);
          return <p className="flex flex-wrap items-baseline gap-x-1.5" key={rate}>
            <strong className={`monetary-amount ${styles.priceList}`}>{boundary < 0 ? rate : rate.slice(0, boundary)}</strong>
            {boundary >= 0 && <span className="text-sm text-ink-soft">{rate.slice(boundary).trim()}</span>}
            {approximate[index] && <span className="text-sm text-ink-soft">({approximate[index]})</span>}
          </p>;
        })}
      </div>}
      {fixed && !sameAvailability(fixed.startDay, fixed.endDay) && <p className="text-sm text-ink-soft">
        {de ? "Mietzeitraum" : "Rental period"}: {rentalDateRange(fixed.startDay, fixed.endDay, locale)}
      </p>}
      {advertised.qualification && <p className="mt-1 text-sm text-ink-soft">{advertised.qualification}</p>}
      {listing.pausedReason === "pricing_review" && <p className="text-sm text-ink-soft">Review the rent for the remaining dates before sharing this home again.</p>}
      {(listing.recurringMandatoryCost || (listing.fixedStayPrice && listing.oneTimeMandatoryCostCents)) && <p className="mt-2 text-sm text-ink-soft">
        {de ? "Miete" : "Rent"}: {listing.fixedStayPrice
          ? formatFixedStayPrice(listing.fixedStayPrice, listing.currency, locale)
          : rates.map(([period, cents]) => listingDetailRate(cents, period, listing.currency, locale)).join(" · ")}
      </p>}
      {(listing.utilityStatus !== null || listing.mandatoryCosts && !mandatoryCostDetails(listing.mandatoryCosts)) && <p className="mt-1 text-sm text-ink-soft">
        {listing.utilityStatus !== null && (de ? {
          included: "Nebenkosten inklusive.", partly_included: "Nebenkosten teilweise inklusive.", not_included: "Nebenkosten nicht inklusive.",
        }[listing.utilityStatus] : `Utilities ${utilityLabels[listing.utilityStatus].toLowerCase()}.`)}
        {listing.mandatoryCosts && !mandatoryCostDetails(listing.mandatoryCosts) && !listing.recurringMandatoryCost && !listing.oneTimeMandatoryCostCents
          && (de ? " Keine verpflichtenden Zusatzkosten." : " No additional mandatory costs.")}
      </p>}
      {listing.recurringMandatoryCost && <p className="mt-1 text-sm text-ink-soft">
        {de ? "Verpflichtende laufende Zusatzkosten" : "Mandatory recurring costs outside rent"}:{" "}
        {listingDetailRate(listing.recurringMandatoryCost.cents, listing.recurringMandatoryCost.period, listing.currency, locale)}
      </p>}
      {listing.oneTimeMandatoryCostCents && <p className="mt-1 text-sm text-ink-soft">
        {de ? "Einmalige verpflichtende Zusatzkosten" : "One-time mandatory charge"}: {formatMoney(listing.oneTimeMandatoryCostCents, listing.currency, true, locale)}
      </p>}
      {listing.mandatoryCosts && mandatoryCostDetails(listing.mandatoryCosts) && <p className="mt-1 break-words text-sm text-ink-soft">
        {de ? "Verpflichtende Zusatzkosten" : "Mandatory costs outside rent"}: {listing.mandatoryCosts}
      </p>}
    </>
  );

  const hasTelegram = Boolean(eligibleOwner?.availableOnTelegram);
  const summary = listing.summary?.trim();
  const description = listing.description?.trim();
  const normalized = (text: string) => text.replace(/\s+/g, " ").trim();
  const summaryIncludesDescription = Boolean(summary && description && normalized(summary).includes(normalized(description))
    && !normalized(description).includes(normalized(summary)));
  const distinctSummary = summary && (!description || !normalized(description).includes(normalized(summary))) ? listing.summary : null;
  const neighbourhood = listing.neighbourhood?.trim();
  const place = neighbourhood && neighbourhood.toLowerCase() !== listing.city.toLowerCase()
    ? `${neighbourhood}, ${listing.city}` : `${listing.city}, ${countryName(listing.country, locale)}`;
  const publicArea = offerPublicArea({ city: listing.city, country: listing.country, cityId: listing.cityId, neighbourhood: neighbourhood || null,
    lat: listing.lat, lng: listing.lng, aroundStreet: listing.propertyDetails?.aroundStreet });
  const saved = isOwner ? undefined : (await savedKeys(viewer.id).catch(() => null))?.saved;
  const save = saved && <SavedPosts saved={saved}><SaveButton post={savedPostKey("offer", id)} /></SavedPosts>;

  return (
    <div className={styles.canvas} lang={locale}>
    <div className={styles.page}>
      <NavTab tab={isOwner && !searchUrl ? "my-posts" : "explore"} />
      <div className="mb-2 flex items-center justify-between gap-3">
        <BackLink exploreReturn exploreLabel={isOwner && !searchUrl ? (de ? "Zurück zu Explore" : "Back to Explore") : undefined}
          href={searchUrl ?? (isOwner ? withMyPostsOrigin(de ? "/my-posts?lang=de" : "/my-posts", from) : de ? "/explore?lang=de" : "/explore")}>
          {searchUrl ? (de ? "Zurück zu den Ergebnissen" : "Back to results") : isOwner ? (de ? "Zurück zu meinen Beiträgen" : "Back to My Posts") : (de ? "Zurück zu Explore" : "Back to Explore")}
        </BackLink>
      </div>
      {listing.status === "hidden" && <HiddenPostNotice locale={locale} />}
      {isOwner && listing.status === "published" && <MembershipEndedNotice userId={viewer.id} kind="offer" id={id} locale={locale} />}
      {listing.status === "taken" && (
        <p className="card bg-paper px-4 py-3 mb-6 text-sm text-ink-soft">
          This home has been taken. It&apos;s kept here for reference.
        </p>
      )}

      {isOwner && viewer.idCheckStatus === "verified" && justPosted && listing.status === "published" && (
        <Moment postKind="offer" title="Your home is up." className="mb-6 max-w-md">
          It&apos;s on the NoticeGlobe now. Members searching your dates will find it
          and can say hello on Telegram.
        </Moment>
      )}
      {isOwner && viewer.idCheckStatus === "verified" && justPosted && listing.status === "published" && <WhosLooking listing={listing} />}

      <div className={styles.spread}>
        <header className={styles.offerHeader}>
          <BesideTitle className={styles.headline} data-long-title={listing.title.length > 105 ? "extra" : listing.title.length > 70 ? "long" : undefined} button={save}>
            <h1 id="listing-title">{listing.title}</h1>
          </BesideTitle>
          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-ink-muted">
            <span className="inline-flex min-w-0 items-center gap-1.5"><ListingInfoIcon name="location" />
              <Suspense fallback={place}><PlaceOnMap publicArea={publicArea}>{place}</PlaceOnMap></Suspense>
            </span>
            <span className="inline-flex min-w-0 items-center gap-1.5"><ListingInfoIcon name="home-type" />{homeType}</span>
          </div>
          {isOwner && <div className="mt-3 flex flex-wrap gap-2">
            <PostEditLink href={postEditorHref(`/listing/${listing.id}`, from, "detail", de)} className="btn btn-primary">{de ? "Beitrag bearbeiten" : "Edit post"}</PostEditLink>
            {ownSharing !== undefined && <ShareOwnPost kind="offer" id={id} title={listing.title} detail={listing.city} isPublic={ownSharing} />}
          </div>}
        </header>

        <div className={`${styles.media} ${styles.frame}`}>
          {photos.length > 0 ? (
            <PhotoCarousel editorial aspectClass="aspect-[4/3]" coverPosition={coverPosition(listing.propertyDetails?.coverFraming)}
              urls={photos.map(key => photoUrl(key, 800))} fullUrls={photos.map(key => photoUrl(key, 1600))} locale={locale} />
          ) : (
            <IllustratedHomeOffer city={listing.city} country={listing.country} />
          )}
          {isOwner && listing.status !== "hidden" && <OfferPhotoEditor id={id} photoKeys={photos} keepPhoto={listing.status === "published"}
            framing={listing.propertyDetails?.coverFraming} framings={listing.propertyDetails?.photoFramings} city={listing.city} country={listing.country} />}
        </div>


        <OfferStickySidebar className={styles.offerSidebar}>
          <section aria-label={de ? "Miete und Verfügbarkeit" : "Price and availability"} className={`${styles.terms} min-w-0 space-y-3`}>
            <div>
              <h2 className="mb-1 flex items-center gap-1.5 v6-h3 text-petrol"><ListingInfoIcon name="money" />{de ? "Miete" : "Rent"}</h2>
              {price}
            </div>
            {listing.depositCents > 0 && <p className="monetary-amount text-sm text-ink-soft">{de ? "Erstattungsfähige Kaution" : "Refundable deposit"}: {formatMoney(listing.depositCents, listing.currency, true, locale)}</p>}
            {(listing.minNights !== null || listing.maxNights !== null) && <p className="text-sm text-ink-soft">
              {listingStayLength(listing.minNights, listing.maxNights, locale)}
            </p>}
            <div className="border-t border-line pt-3 [&>div]:flex [&>div]:flex-wrap [&>div]:items-center [&>div]:justify-between [&>div]:gap-x-3">
              <AvailabilityCalendar blocks={listing.blocks} openEndedStartDay={listing.openEndedStartDay} minimumNights={listing.minNights} flexibleDays={listing.flexibleDays} locale={locale} popup />
            </div>
            {(orderedFacts.length > 0 || hasSharedLiving) && <div className="border-t border-line pt-3">
              {orderedFacts.length > 0 && <ListingFacts facts={orderedFacts} />}
              {hasSharedLiving && <p className="mt-2 whitespace-pre-wrap break-words text-sm text-ink-soft">{details?.sharedLiving}</p>}
            </div>}
            {fit && <div className="bg-[#E3EEE7] p-3">
              <FitMeter percent={fit.fit.percent} unknown={fit.fit.unknown} against={fit.filters ? "filters" : "search"} locale={locale} />
              {match && !matchDatesAlreadyShown && <p className="mt-1 text-sm">
                {de ? "Passende Daten" : "Matching dates"}: {rentalDateRange(match.checkIn, match.checkOut, locale)} · {nightLabel(match.checkOut - match.checkIn)}
              </p>}
              {match?.totalCents !== undefined && (!matchTotalAlreadyShown || match.aboveBudget) && <p className="mt-1 text-sm">
                <strong>{formatMoney(match.totalCents, listing.currency, true, locale)} {de ? "insgesamt" : "total"}</strong>
                {match.aboveBudget && (de ? " · Über deinem Budget" : " · Above your budget")}
              </p>}
              <FitReasons plain={matchLevel(fit.fit.percent, fit.fit.unknown) === "open"} reasons={fit.fit.reasons.filter(reason => reason !== fit.fit.budgetReason)} locale={locale} />
              <p className="mt-1 text-sm">{fit.against}</p>
            </div>}
          </section>

          <ListingContactSection locale={locale} member={member ? { ...listing.host, profileSticker: isOwner ? viewer.profileSticker : eligibleOwner?.profileSticker } : null}
            experienceCount={experienceCount}
            contact={!isOwner && live && <ContactReveal {...contactProps} available={hasTelegram} fullWidth welcomeStyle />}>
            {!isOwner && !live && <p className="text-sm text-ink-muted">{de ? "Dieses Zuhause ist nicht mehr verfügbar." : "This home is no longer available."}</p>}
            {shareable && <SharePost path={sharedPostPath("offer", id)} title={listing.title} detail={listing.city} />}
          </ListingContactSection>
        </OfferStickySidebar>

        <div className={styles.article}>
          <div className={styles.articleText}>
            {(distinctSummary || description) && (
              <ListingStory kind="offer" locale={locale}>
                {[distinctSummary, description && !summaryIncludesDescription ? listing.description : null].filter(Boolean).join("\n\n")}
              </ListingStory>
            )}
            {showSwap && (
              <section aria-label={de ? "Wohnungstausch" : "Home swap"} className="mt-6">
                <HomeSwapIndicator locale={locale} />
                {listing.swapDestination && <p className="mt-1 break-words text-sm text-ink-soft">{de ? `Gesucht wird ein Zuhause in ${joinSwapPlaces(splitSwapPlaces(listing.swapDestination), "oder")}.` : `The host would like to stay in ${listing.swapDestination}.`}</p>}
              </section>
            )}
            {experiences && <div className="mt-6">{experiences}</div>}
          </div>
          <section>
            <h2 id="neighbourhood" tabIndex={-1} className="v6-h2 scroll-mt-4 outline-none">{de ? "Die Nachbarschaft." : "The neighbourhood."}</h2>
            <p className="mt-1 text-sm text-ink-soft">{de ? "Die Karte zeigt die ungefähre Lage." : "The map shows the approximate area."}</p>
            <Suspense fallback={<div className="mt-3 h-64 bg-paper" aria-label={de ? "Karte wird geladen" : "Loading neighbourhood map"} />}>
              <OfferNeighbourhoodMap locale={locale} publicArea={publicArea} />
            </Suspense>
          </section>
          {!isOwner && <div><ReportButton listingId={listing.id} locale={locale} /></div>}
        </div>
      </div>
    </div>
    </div>
  );
}

type PublicArea = ReturnType<typeof offerPublicArea>;

/** The place under the title leads to the map below, when there is one. */
async function PlaceOnMap({ publicArea, children }: { publicArea: PublicArea; children: string }) {
  return await publicArea ? <JumpLink to="neighbourhood">{children}</JumpLink> : children;
}

async function OfferNeighbourhoodMap({ publicArea, locale }: { locale: "en" | "de"; publicArea: PublicArea }) {
  const area = await publicArea;
  return area ? <div className="mt-3 h-64"><ListingMapPanel publicArea={area} /></div>
    : <p className="mt-2 text-sm text-ink-muted">{locale === "de" ? "Für diesen Ort ist keine Karte verfügbar." : "A map is unavailable for this location."}</p>;
}
