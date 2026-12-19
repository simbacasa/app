import { HiddenPostNotice } from "@/components/hidden-post-notice";
import { countryName } from "@/lib/explore-locations";
import { experienceCounts } from "@/components/experience-breakdown";
import { OfferExperiences } from "@/components/offer-experiences";
import { ExperienceStories } from "@/components/experience-stories";
import { completedExperienceCount, publishedExperiences } from "@/lib/home-sharing-experiences";
import { experiencesEnabled } from "@/lib/pilot-flags";
import { Suspense } from "react";
import { utilityLabels } from "@/lib/utilities";
import { amenityLabels, retainedHomeFeatures, type HomeAmenity } from "@/lib/property-details";
import { and, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { listings, users } from "@/db/schema";
import { approvedPostOwner, liveOfferFilter } from "@/lib/post-discovery";
import { hasAcceptedOnboarding } from "@/lib/onboarding-progress";
import { requireVerifiedMarketplace, canSeeNames, withoutIdentity } from "@/lib/access";
import { WindowTitleBar } from "@/components/v6/window-title-bar";
import { NavTab } from "@/components/v6/nav-tab";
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
import { formatFixedStayPrice, formatMoney, quotedRates } from "@/lib/pricing";
import { AvailabilityCalendar } from "@/components/availability-calendar";
import { homeSharingGuideHref, homeSharingGuideName } from "@/lib/home-sharing-guide";
import { ContactReveal } from "@/components/contact-reveal";
import { ReportButton } from "@/components/report-button";
import { ListingMapPanel } from "@/components/listing-map-panel";
import { ListingContactNotes, ListingContactSection } from "@/components/listing-contact-section";
import { contactAvailableSql } from "@/lib/contact";
import { offerPublicArea } from "@/lib/offer-public-area";
import { withMyPostsOrigin } from "@/lib/my-posts-navigation";
import { WhosLooking } from "@/components/whos-looking";
import { DetailFitNote } from "@/components/detail-fit-note";
import { bestHomeFit, homeFit, wantsFromSearchUrl, type DetailFit } from "@/lib/detail-fit";
import { getRequestsBySeeker, isActiveRequest } from "@/lib/requests";
import { formatRange } from "@/lib/dates";

export const dynamic = "force-dynamic";

export default async function ListingPage({ params, searchParams }: {
  params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const id = Number((await params).id);
  const { posted, fromSearch, lang, from } = await searchParams;
  const locale: "en" | "de" = lang === "de" ? "de" : "en";
  const justPosted = posted === "1";
  const searchUrl = typeof fromSearch === "string" && fromSearch.startsWith("/search?") ? fromSearch : null;
  if (!Number.isInteger(id)) notFound();

  const viewer = await currentUser();
  if (!viewer) redirect(`/sign-in?${new URLSearchParams({ next: withMyPostsOrigin(`/listing/${id}`, from) })}`);
  if (viewer.isBanned) notFound();
  requireVerifiedMarketplace(viewer, withMyPostsOrigin(`/listing/${id}`, from), locale === "de");
  const listing = await getListing(id);
  if (!listing || listing.status === "draft") notFound();

  const isOwner = viewer?.id === listing.hostId;
  if (!isOwner && listing.status === "hidden") notFound();
  const [eligibleOwner] = await getDb().select({ availableOnTelegram: contactAvailableSql() }).from(users)
    .where(and(eq(users.id, listing.hostId), approvedPostOwner())).limit(1);
  if (!eligibleOwner && !isOwner) notFound();
  const [live] = !isOwner ? await getDb().select({ id: listings.id }).from(listings)
    .innerJoin(users, eq(listings.hostId, users.id)).where(and(eq(listings.id, id), liveOfferFilter())).limit(1) : [];
  // Paused (availability not confirmed, or membership ran out): only its owner sees it.
  if (!isOwner && !live) notFound();
  // Signed-in people see the whole post (never the street address); who's
  // hosting, contacting them and their member page are for members.
  const member = isOwner || canSeeNames(viewer);
  if (!member) listing.host = withoutIdentity(listing.host);
  const showExperiences = experiencesEnabled() && viewer.memberStatus === "member";
  const [reviews, experienceCount] = showExperiences ? await Promise.all([
    publishedExperiences(listing.hostId, listing.id),
    completedExperienceCount(listing.hostId),
  ]) : [[], 0] as const;
  const experiences = reviews.length > 0 && (
    <OfferExperiences counts={experienceCounts(reviews)}>
      <ExperienceStories reviews={reviews} hostName={listing.host.name?.trim().split(/\s+/)[0] || "this member"} showAll />
    </OfferExperiences>
  );
  const contactNotes = <ListingContactNotes report={!isOwner && <ReportButton listingId={listing.id} locale={locale} />} />;
  const photos = viewer ? listing.photoKeys : listing.photoKeys.slice(0, 1);

  // How well it fits the search you came from, or else your own search post here.
  let fit: { fit: DetailFit; against: string } | null = null;
  if (!isOwner && live) {
    const fromUrl = wantsFromSearchUrl(searchUrl);
    if (fromUrl) {
      const f = homeFit(listing, fromUrl);
      if (f) fit = { fit: f, against: `with the search you came from, ${formatRange(fromUrl.checkIn, fromUrl.checkOut)}` };
    } else if (viewer.idCheckStatus === "verified") {
      const best = bestHomeFit(listing, (await getRequestsBySeeker(viewer.id).catch(() => [])).filter(isActiveRequest));
      if (best) fit = { fit: best.fit, against: best.label };
    }
  }

  const rates = quotedRates(listing);
  const copy = listingDetailCopy[locale];
  const homeType = copy.roomTypes[listing.roomType];
  const de = locale === "de";
  const details = listing.propertyDetails;
  const amenityNames: Record<HomeAmenity, string> = de ? {
    wifi: "WLAN", workspace: "Arbeitsplatz", elevator: "Aufzug", stepFreeEntrance: "Stufenloser Eingang",
    balcony: "Balkon", bathtub: "Badewanne", washer: "Waschmaschine", dishwasher: "Geschirrspüler", terrace: "Terrasse", garden: "Gartenzugang",
  } : amenityLabels;
  const amenityIcons: Partial<Record<HomeAmenity, OverviewFact["icon"]>> = {
    wifi: "room", workspace: "room", garden: "heart",
  };
  const facts: OverviewFact[] = [
    ...(listing.roomType === "shared" && listing.flatmateCount ? [{ icon: "people" as const, text: copy.flatmates(listing.flatmateCount) }] : []),
    ...(listing.maxGuests !== null ? [{ icon: "people" as const, text: copy.sleeps(listing.maxGuests) }] : []),
    ...(listing.anmeldung ? [{ icon: "pin" as const, text: copy.registration }] : []),
  ];
  if (listing.country === "DE" && details?.registrationPossible === false) {
    facts.push({ icon: "pin", text: de ? "Anmeldung nicht möglich" : "Anmeldung not possible" });
  }
  if (details?.petPolicy === "by_agreement") {
    facts.push({ icon: "heart", text: de ? "Haustiere nach Absprache" : "Pets by agreement" });
  } else if (details?.petPolicy === "not_allowed") {
    facts.push({ icon: "heart", text: de ? "Keine Haustiere erlaubt" : "Pets not allowed" });
  } else if (listing.petsAllowed || details?.petPolicy === "welcome") {
    facts.push({ icon: "heart", text: copy.pets });
  }
  if (listing.flintaOnly) facts.push({ icon: "verified", text: copy.flinta });

  if (details) {
    if (details.sizeSqm != null) facts.push({ icon: "room", text: `${details.sizeSqm} m²` });
    if (details.bedrooms != null) facts.push({ icon: "room", text: `${details.bedrooms} ${de ? "Schlafzimmer" : details.bedrooms === 1 ? "bedroom" : "bedrooms"}` });
    if (details.furnishing) facts.push({ icon: "room", text: de ? {
      Furnished: "Möbliert", "Partly furnished": "Teilmöbliert", Unfurnished: "Unmöbliert",
    }[details.furnishing] : details.furnishing });
    if (details.smoking) facts.push({ icon: "room", label: de ? "Rauchen in Innenräumen" : "Smoking indoors", text: de ? {
      Allowed: "Erlaubt", "Not allowed": "Nicht erlaubt", "Ask me": "Bitte nachfragen",
    }[details.smoking] : details.smoking });
    if (details.floor) facts.push({ icon: "room", label: de ? "Etage" : "Floor", text: details.floor });
    for (const key of retainedHomeFeatures) {
      const known = details.featureFlags?.[key];
      if (known === true || details.amenities.includes(key)) facts.push({ icon: amenityIcons[key] ?? "room", text: amenityNames[key] });
      else if (known === false) facts.push({ icon: amenityIcons[key] ?? "room", label: amenityNames[key], text: de ? "Nicht vorhanden" : "Not available" });
    }
    if (details.amenities.includes("accessibleEntrance")) facts.push({ icon: "room", text: de ? "Barrierefreier Eingang" : amenityLabels.accessibleEntrance });
  }

  const contactProps = {
    listingId: listing.id,
    contactName: member ? listing.host.name : null,
    supportingText: "Your next home starts with a hello.",
    signedIn: Boolean(viewer),
    member: viewer ? isMember(viewer) : false,
    onboardingAccepted: viewer ? hasAcceptedOnboarding(viewer) : false,
    idCheckStatus: viewer?.idCheckStatus ?? "none",
    locale,
  };

  const price = (
    <>
      {listing.fixedStayPrice && <p className="font-serif text-2xl font-semibold text-petrol">
        {formatFixedStayPrice(listing.fixedStayPrice, listing.currency)}
      </p>}
      {listing.pausedReason === "pricing_review" && <p className="text-sm text-ink-soft">Review the rent for the remaining dates before sharing this home again.</p>}
      <ul role="list" aria-label="Rental rates" className="flex flex-wrap gap-x-5 gap-y-1 font-serif text-2xl font-semibold text-petrol tabular-nums leading-snug">
        {rates.map(([period, cents]) => (
          <li key={period} className="whitespace-nowrap">{listingDetailRate(cents, period, listing.currency, locale)}</li>
        ))}
      </ul>
      {listing.utilityStatus !== null && <p className="mt-2 text-sm text-ink-soft">
        {de ? "Nebenkosten" : "Utilities"} · {de ? {
          included: "Inklusive", partly_included: "Teilweise inklusive", not_included: "Nicht inklusive",
        }[listing.utilityStatus] : utilityLabels[listing.utilityStatus]}
      </p>}
      {listing.mandatoryCosts && <p className="mt-1 break-words text-sm text-ink-soft">
        {de ? "Verpflichtende Zusatzkosten" : "Mandatory costs outside rent"} · {listing.mandatoryCosts}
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
  const infoFrame = "border border-petrol/45 bg-paper px-4 py-4 sm:px-5";

  return (
    <div className="mx-auto max-w-6xl px-5 pt-0 pb-6 sm:pt-6 lg:px-6 lg:pt-10">
      <NavTab tab={isOwner && !searchUrl ? "my-posts" : "explore"} />
      <div className="mb-2">
        <BackLink exploreReturn href={searchUrl ?? (isOwner ? withMyPostsOrigin("/my-listings", from) : "/explore")}>
          {searchUrl ? "Back to results" : isOwner ? "Back to My Posts" : "Back to Find a home"}
        </BackLink>
      </div>
      {listing.status === "hidden" && <HiddenPostNotice locale={locale} />}
      {listing.status === "taken" && (
        <p className="card bg-paper px-4 py-3 mb-6 text-sm text-ink-soft">
          This place has been taken. It&apos;s kept here for reference.
        </p>
      )}

      {isOwner && viewer.idCheckStatus === "verified" && justPosted && listing.status === "published" && (
        <Moment title="Your home is up." className="mb-6 max-w-md">
          It&apos;s on the board now. People searching your dates will find it
          and can say hello on Telegram.
        </Moment>
      )}
      {isOwner && viewer.idCheckStatus === "verified" && justPosted && listing.status === "published" && <WhosLooking listing={listing} />}

      <div className="grid items-start gap-x-10 gap-y-5 lg:grid-cols-[minmax(0,1fr)_minmax(15rem,19rem)] lg:gap-y-0">
        <div className="min-w-0 lg:col-start-1 lg:row-start-1">
          {photos.length > 0 ? (
            <PhotoCarousel className="border border-petrol bg-paper shadow-[3px_3px_0_var(--color-line-strong)]" preserveProportions
              urls={photos.map(key => photoUrl(key, 800))} fullUrls={photos.map(key => photoUrl(key, 1600))} locale={locale} />
          ) : (
            <div className="border border-petrol bg-paper">
              <WindowTitleBar label={locale === "de" ? "Fotos vom Zuhause" : "Home photographs"} />
              <div className="grid aspect-video place-items-center text-sm text-ink-muted">No photos yet</div>
            </div>
          )}
          <header className="mb-5 mt-5 sm:mt-6">
            <h1 id="listing-title" className="v6-h1 text-balance [overflow-wrap:anywhere]">{listing.title}</h1>
            <p className="mt-1.5 text-sm text-ink-muted">{place} · {homeType}</p>
          </header>
          <section aria-label="Price and availability" className={infoFrame + " space-y-3"}>
            <div>
              <h2 className="mb-1 font-retro text-lg text-petrol">{locale === "de" ? "Miete" : "Rent"}</h2>
              {price}
            </div>
            {listing.depositCents > 0 && <p className="text-sm text-ink-soft">{copy.deposit(formatMoney(listing.depositCents, listing.currency))}</p>}
            {(listing.minNights !== null || listing.maxNights !== null) && <p className="text-sm text-ink-soft">
              {listingStayLength(listing.minNights, listing.maxNights, locale)}
            </p>}
            <AvailabilityCalendar blocks={listing.blocks} flexibleDays={listing.flexibleDays} locale={locale} popup />
            {fit && <DetailFitNote fit={fit.fit} against={fit.against} />}
          </section>
        </div>

        <ListingContactSection kind="offer" locale={locale} member={member ? listing.host : null}
          className="lg:col-start-2 lg:row-span-2 lg:row-start-1"
          experienceCount={experienceCount}
          experiences={experiences && <div className="hidden lg:block">{experiences}</div>}
          contact={!isOwner && live ? <>
            <ContactReveal {...contactProps} available={hasTelegram} fullWidth />
            <Link href={homeSharingGuideHref(locale)}
              className="v6-link inline-flex min-h-11 items-center text-sm">
              {homeSharingGuideName[locale]}
            </Link>
          </> : undefined}
          supporting={<div className="hidden lg:block">{contactNotes}</div>}>
          {isOwner ? (
            <div className="space-y-2">
              <h2 className="v6-h2 text-petrol">This is your home offer.</h2>
              <Link href={withMyPostsOrigin(`/listing/${listing.id}/edit`, from)} className="btn btn-primary w-full">Edit your post</Link>
            </div>
          ) : !live && <p className="text-sm text-ink-muted">This home is no longer available.</p>}
        </ListingContactSection>

        <div className="min-w-0 lg:col-start-1 lg:row-start-2">
          <section aria-labelledby="offer-details" className={infoFrame + " lg:border-t-0"}>
            <h2 id="offer-details" className="mb-3 v6-h2">{copy.homeDetails}</h2>
            <ListingFacts facts={facts} />
            {listing.roomType === "shared" && listing.propertyDetails?.sharedLiving && (
              <p className="mt-3 whitespace-pre-wrap break-words text-sm text-ink-soft">{listing.propertyDetails.sharedLiving}</p>
            )}
          </section>
          {(distinctSummary || listing.description?.trim()) && (
            <ListingStory kind="offer" locale={locale}>
              {[distinctSummary, description && !summaryIncludesDescription ? listing.description : null].filter(Boolean).join("\n\n")}
            </ListingStory>
          )}
          {experiences && <div className="mt-5 lg:hidden">{experiences}</div>}
          <div className="mt-3 lg:hidden">{contactNotes}</div>
          {listing.swapDestination && (
            <section aria-label="Swap possible" className="mt-6 max-w-xl border border-petrol bg-paper">
              <WindowTitleBar label="Swap possible" />
              <p className="break-words px-4 py-3 text-sm">The host would like to stay in {listing.swapDestination}.</p>
            </section>
          )}
          <section className="mt-7">
            <h2 className="v6-h2">The neighbourhood.</h2>
            <p className="mt-1 text-sm text-ink-soft">The map shows the approximate area.</p>
            <Suspense fallback={<div className="mt-3 h-64 border border-line bg-paper" aria-label="Loading neighbourhood map" />}>
              <OfferNeighbourhoodMap location={{ city: listing.city, country: listing.country, cityId: listing.cityId, neighbourhood: neighbourhood || null }} />
            </Suspense>
          </section>
        </div>
      </div>
    </div>
  );
}

async function OfferNeighbourhoodMap({ location }: {
  location: Pick<FullListing, "city" | "country" | "cityId" | "neighbourhood">;
}) {
  const publicArea = await offerPublicArea(location);
  return publicArea ? <div className="mt-3 h-64"><ListingMapPanel publicArea={publicArea} /></div>
    : <p className="mt-2 text-sm text-ink-muted">A map is unavailable for this location.</p>;
}
