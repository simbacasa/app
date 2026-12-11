import { utilityLabels } from "@/lib/utilities";
import { amenityLabels, describeProperty } from "@/lib/property-details";
import { polaroidFrame } from "@/components/v6/polaroid";
import { and, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { listings, users } from "@/db/schema";
import { approvedPostOwner, liveOfferFilter } from "@/lib/post-discovery";
import { hasAcceptedOnboarding } from "@/lib/onboarding-progress";
import { canSeeNames, withoutIdentity } from "@/lib/access";
import { WindowTitleBar } from "@/components/v6/window-title-bar";
import { NavTab } from "@/components/v6/nav-tab";
import { BackLink } from "@/components/v6/back-link";
import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { Moment } from "@/components/v6/moment";
import { getListing } from "@/lib/listings";
import { currentUser, isMember } from "@/lib/session";
import { photoUrl } from "@/lib/photos";
import { PhotoCarousel } from "@/components/photo-carousel";
import { approximate, areaOf } from "@/lib/visibility";
import { listingDetailCopy, listingDetailRate, listingStayLength } from "@/lib/listing-detail-copy";
import { ListingOverview, ListingStory, type OverviewFact } from "@/components/listing-overview";
import { formatFixedStayPrice, formatMoney, quotedRates } from "@/lib/pricing";
import { AvailabilityCalendar } from "@/components/availability-calendar";
import { ContactReveal } from "@/components/contact-reveal";
import { ListingContactSection } from "@/components/listing-contact-section";
import { ReportButton } from "@/components/report-button";
import { ListingMapPanel } from "@/components/listing-map-panel";
import { MemberContactRow } from "@/components/member-contact-row";
import { PledgeMark } from "@/components/brand/trust";
import { PostKind } from "@/components/post-kind";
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
  const { posted, fromSearch, lang } = await searchParams;
  const locale: "en" | "de" = lang === "de" ? "de" : "en";
  const justPosted = posted === "1";
  const searchUrl = typeof fromSearch === "string" && fromSearch.startsWith("/search?") ? fromSearch : null;
  if (!Number.isInteger(id)) notFound();

  const viewer = await currentUser();
  if (!viewer) redirect(`/sign-in?next=/listing/${id}`);
  if (viewer.isBanned) notFound();
  const listing = await getListing(id);
  if (!listing || listing.status === "hidden" || listing.status === "draft") notFound();

  const isOwner = viewer?.id === listing.hostId;
  const [eligibleOwner] = await getDb().select({ id: users.id }).from(users)
    .where(and(eq(users.id, listing.hostId), approvedPostOwner())).limit(1);
  if (!eligibleOwner && !isOwner) notFound();
  const [live] = !isOwner ? await getDb().select({ id: listings.id }).from(listings)
    .innerJoin(users, eq(listings.hostId, users.id)).where(and(eq(listings.id, id), liveOfferFilter())).limit(1) : [];
  // Paused (availability not confirmed, or membership ran out): only its owner sees it.
  if ((listing.status === "paused" && !isOwner) || (!viewer && !live)) notFound();
  // Signed-in people see the whole post (never the street address); who's
  // hosting, contacting them and their member page are for members.
  const member = isOwner || canSeeNames(viewer);
  if (!member) listing.host = withoutIdentity(listing.host);
  const photos = viewer ? listing.photoKeys : listing.photoKeys.slice(0, 1);
  const pin = { lat: approximate(listing.lat), lng: approximate(listing.lng) };

  // How well it fits the search you came from, or else your own search post here.
  let fit: { fit: DetailFit; against: string } | null = null;
  if (!isOwner) {
    const fromUrl = wantsFromSearchUrl(searchUrl);
    if (fromUrl) {
      const f = homeFit(listing, fromUrl);
      if (f) fit = { fit: f, against: `with the search you came from, ${formatRange(fromUrl.checkIn, fromUrl.checkOut)}` };
    } else if (viewer) {
      const best = bestHomeFit(listing, (await getRequestsBySeeker(viewer.id).catch(() => [])).filter(isActiveRequest));
      if (best) fit = { fit: best.fit, against: best.label };
    }
  }

  const rates = quotedRates(listing);
  const copy = listingDetailCopy[locale];
  const homeType = copy.roomTypes[listing.roomType];
  const facts: OverviewFact[] = [
    { icon: "room", text: homeType },
    ...(listing.roomType === "shared" && listing.flatmateCount ? [{ icon: "people" as const, text: copy.flatmates(listing.flatmateCount) }] : []),
    { icon: "people", text: copy.sleeps(listing.maxGuests) },
    { icon: "calendar", text: listingStayLength(listing.minNights, listing.maxNights, locale) },
    { icon: "euro", text: listing.depositCents === 0 ? copy.noDeposit : copy.deposit(formatMoney(listing.depositCents, listing.currency)) },
    { icon: "pin", text: listing.anmeldung ? copy.registration : copy.noRegistration },
  ];
  if (listing.petsAllowed) facts.push({ icon: "heart", text: copy.pets });
  if (listing.flintaOnly) facts.push({ icon: "verified", text: copy.flinta });

  for (const text of describeProperty(listing.propertyDetails)) facts.push({ icon: "room", text });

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
      {listing.fixedStayPrice && <p className="text-[1.125rem] font-semibold">
        {formatFixedStayPrice(listing.fixedStayPrice, listing.currency)}
      </p>}
      {listing.pausedReason === "pricing_review" && <p className="text-sm text-ink-soft">Review the rent for the remaining dates before sharing this home again.</p>}
      <ul role="list" aria-label="Rental rates" className="flex flex-wrap gap-x-5 gap-y-1 text-[1.125rem] font-semibold tabular-nums leading-snug">
        {rates.map(([period, cents]) => (
          <li key={period} className="whitespace-nowrap">{listingDetailRate(cents, period, listing.currency, locale)}</li>
        ))}
      </ul>
      {listing.utilityStatus !== null && <p className="mt-2 text-sm text-ink-soft">
        Utilities: {utilityLabels[listing.utilityStatus]}
      </p>}
      {listing.mandatoryCosts && <p className="mt-1 break-words text-sm text-ink-soft">
        Mandatory costs outside rent · {listing.mandatoryCosts}
      </p>}
      {rates.length === 1 && rates[0][0] !== "night" && (
        <p className="mt-0.5 text-xs text-ink-faint">
          about {formatMoney(listing.pricePerNightCents, listing.currency)} a night
        </p>
      )}
    </>
  );

  return (
    <div className="mx-auto max-w-6xl px-5 pt-0 pb-6 sm:pt-6 lg:px-6 lg:pt-10">
      <NavTab tab={isOwner && !searchUrl ? "my-posts" : "explore"} />
      <div className="mb-2">
        <BackLink href={searchUrl ?? (isOwner ? "/my-listings" : "/explore")}>
          {searchUrl ? "Back to results" : isOwner ? "Back to My Posts" : "Back to Find a home"}
        </BackLink>
      </div>
      {listing.status === "taken" && (
        <p className="card bg-paper px-4 py-3 mb-6 text-sm text-ink-soft">
          This place has been taken. It&apos;s kept here for reference.
        </p>
      )}

      {isOwner && justPosted && listing.status === "published" && (
        <Moment title="Your home is up." className="mb-6 max-w-md">
          It&apos;s on the board now. People searching your dates will find it
          and can say hello on Telegram.
        </Moment>
      )}
      {isOwner && justPosted && listing.status === "published" && <WhosLooking listing={listing} />}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-12">
        <div className="min-w-0">
          <section aria-labelledby="listing-title" className={`${polaroidFrame} mb-3`}>
            {photos.length > 0 ? (
              <PhotoCarousel urls={photos.map((key) => photoUrl(key, 800))}
                fullUrls={photos.map((key) => photoUrl(key, 1600))} locale={locale} />
            ) : (
              <div className="grid aspect-[16/9] max-h-72 place-items-center bg-[#EEE9DF]">
                <span className="text-sm text-ink-muted">No photos yet</span>
              </div>
            )}
            <div className="px-2 pt-4 sm:px-3 sm:pt-5">
              <PostKind kind="offer" />
              <h1 id="listing-title" className="v6-h1 mt-2 text-balance break-words">{listing.title}</h1>
              <p className="mt-1.5 text-sm text-ink-muted">{areaOf(listing.address, listing.city, listing.neighbourhood)} · {homeType}</p>
              {listing.summary && (
                <p className="mt-3 max-w-prose break-words text-[1.0625rem] leading-relaxed text-ink">{listing.summary}</p>
              )}
              <div className="mt-4 border-t border-line pt-3">{price}</div>
            </div>
          </section>
          <div className="lg:hidden">
            <MemberContactRow kind="offer" member={member ? listing.host : null} locale={locale}
              extra={listing.fairRentPledged && <PledgeMark />}>
              {!isOwner && live && <ContactReveal {...contactProps} compact />}
            </MemberContactRow>
          </div>
          <ListingOverview kind="offer" facts={facts} locale={locale}>
            <AvailabilityCalendar blocks={listing.blocks} flexibleDays={listing.flexibleDays} locale={locale} />
            {fit && <DetailFitNote fit={fit.fit} against={fit.against} />}
          </ListingOverview>

          {viewer && listing.description && (
            <ListingStory kind="offer" locale={locale}>
              {listing.description}
            </ListingStory>
          )}

          {viewer && listing.roomType === "shared" && listing.propertyDetails?.sharedLiving && (
            <p className="mt-4 max-w-prose whitespace-pre-wrap break-words text-sm text-ink-soft">{listing.propertyDetails.sharedLiving}</p>
          )}
          {!!listing.propertyDetails?.amenities.length && (
            <section className="mt-6">
              <h2 className="v6-h2">What you’ll find here.</h2>
              <ul className="mt-2 grid gap-2 sm:grid-cols-2">
                {listing.propertyDetails.amenities.map((amenity) => <li key={amenity}>{amenityLabels[amenity]}</li>)}
              </ul>
            </section>
          )}
          {viewer && listing.swapDestination && (
            <section aria-label="Swap possible" className="mt-6 max-w-xl border-2 border-petrol bg-[#FFFCF6] shadow-[4px_4px_0_var(--color-line-strong)]">
              <WindowTitleBar label="Swap possible" />
              <p className="break-words px-4 py-3 text-sm">The host would like to stay in {listing.swapDestination}.</p>
            </section>
          )}

          <section className="mt-6">
            <h2 className="v6-h2">The neighbourhood.</h2>
            <p className="mt-1 text-sm text-ink-soft">The map shows the approximate area.</p>
            <div className="mt-3 h-64">
              <ListingMapPanel neutralMarker
                pins={[{
                  id: listing.id, lat: pin.lat, lng: pin.lng, title: listing.title,
                  pricePerNightCents: listing.pricePerNightCents, currency: listing.currency,
                }]}
              />
            </div>
          </section>
        </div>

        <ListingContactSection kind="offer" member={member ? listing.host : null} locale={locale}
          pledged={listing.fairRentPledged}
          contact={!isOwner && live ? <ContactReveal {...contactProps} fullWidth /> : null}
          report={viewer && !isOwner ? <ReportButton listingId={listing.id} /> : null}>
          {isOwner ? (
            <div className="flex items-center justify-between gap-4">
              <p className="text-sm text-ink-soft">This is your listing.</p>
              {listing.blocks.length > 0 && <Link href={`/listing/${listing.id}/edit`} className="btn btn-secondary">Edit</Link>}
            </div>
          ) : !live ? <p className="text-sm text-ink-muted">This home is no longer available.</p> : null}
        </ListingContactSection>
      </div>
    </div>
  );
}
