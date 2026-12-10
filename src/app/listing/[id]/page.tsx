import { and, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { listings, users } from "@/db/schema";
import { approvedPostOwner, liveOfferFilter } from "@/lib/post-discovery";
import { hasAcceptedOnboarding } from "@/lib/onboarding-progress";
import { canSeeNames, requireSignedIn, withoutIdentity } from "@/lib/access";
import { WindowTitleBar } from "@/components/v6/window-title-bar";
import { NavTab } from "@/components/v6/nav-tab";
import { BackLink } from "@/components/v6/back-link";
import { notFound } from "next/navigation";
import Link from "next/link";
import { Moment } from "@/components/v6/moment";
import { getListing } from "@/lib/listings";
import { currentUser, isIdVerified, isMember } from "@/lib/session";
import { photoUrl } from "@/lib/photos";
import { PhotoCarousel } from "@/components/photo-carousel";
import { approximate, areaOf } from "@/lib/visibility";
import { stayLengthLabel } from "@/lib/listing-rules";
import { formatAllRates, formatMoney, quotedRates } from "@/lib/pricing";
import { AvailabilityCalendar } from "@/components/availability-calendar";
import { ContactReveal } from "@/components/contact-reveal";
import { ReportButton } from "@/components/report-button";
import { ListingMapPanel } from "@/components/listing-map-panel";
import { Avatar } from "@/components/avatar";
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
  const { posted, fromSearch } = await searchParams;
  const justPosted = posted === "1";
  const searchUrl = typeof fromSearch === "string" && fromSearch.startsWith("/search?") ? fromSearch : null;
  if (!Number.isInteger(id)) notFound();

  requireSignedIn(await currentUser().catch(() => null), `/listing/${id}`);
  const listing = await getListing(id);
  if (!listing || listing.status === "hidden" || listing.status === "draft") notFound();

  const viewer = await currentUser().catch(() => null);
  const isOwner = viewer?.id === listing.hostId;
  const [eligibleOwner] = await getDb().select({ id: users.id }).from(users)
    .where(and(eq(users.id, listing.hostId), approvedPostOwner())).limit(1);
  if (!eligibleOwner && !isOwner) notFound();
  const [live] = !isOwner ? await getDb().select({ id: listings.id }).from(listings)
    .innerJoin(users, eq(listings.hostId, users.id)).where(and(eq(listings.id, id), liveOfferFilter())).limit(1) : [];
  // Paused (availability not confirmed, or membership ran out): only its owner sees it.
  if (listing.status === "paused" && !isOwner) notFound();
  // Signed-in people see the whole post (never the street address); who's
  // hosting, contacting them and their member page are for members.
  const member = isOwner || canSeeNames(viewer);
  if (!member) listing.host = withoutIdentity(listing.host);
  const photos = listing.photoKeys;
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
  const stayRule = stayLengthLabel(listing.minNights, listing.maxNights);

  const placeFacts = [
    listing.roomType === "whole_flat"
      ? "Whole flat"
      : listing.flatmateCount
        ? `Shared with ${listing.flatmateCount} flatmate${listing.flatmateCount === 1 ? "" : "s"}`
        : "Shared flat",
    `Sleeps ${listing.maxGuests}`,
    stayRule,
  ];
  const stayConditions = [
    listing.depositCents === 0 ? "No deposit" : `${formatMoney(listing.depositCents, listing.currency)} deposit`,
    listing.anmeldung ? "Anmeldung possible" : "No Anmeldung",
    ...(listing.petsAllowed ? ["Pets welcome"] : []),
    ...(listing.flintaOnly ? ["FLINTA only"] : []),
  ];

  const price = (
    <>
      <p className="text-[1.125rem] font-semibold tabular-nums leading-snug lg:text-[1.375rem]">
        {formatAllRates(listing, listing.currency)}
      </p>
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

      {/* Photos first, one at a time: the details stay a swipe away. */}
      {photos.length > 0 ? (
        <div className="-mx-5 mb-6 sm:mx-0 lg:max-w-4xl">
          <PhotoCarousel urls={photos.map((key) => photoUrl(key, 1600))} />
        </div>
      ) : (
        <div className="-mx-5 mb-6 grid aspect-[16/9] max-h-72 place-items-center bg-[#EEE9DF] sm:mx-0 lg:max-w-4xl">
          <span className="text-sm text-ink-muted">No photos yet</span>
        </div>
      )}

      <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-12">
        <div className="min-w-0">
          <PostKind kind="offer" />
          <h1 className="v6-h1 mt-2 text-balance">
            {listing.title}
          </h1>
          <p className="mt-1.5 text-sm text-ink-muted">
            {areaOf(listing.address, listing.city)}
          </p>
          {fit && <DetailFitNote fit={fit.fit} against={fit.against} />}
          <div className="mt-4 lg:hidden">{price}</div>

          {/* The person behind the home: the same member line as everywhere. */}
          {member ? (
            <Link href={`/members/${listing.host.id}`}
                  className="mt-6 flex items-center gap-3 border-y border-line py-4 group">
              <Avatar name={listing.host.name} image={listing.host.image} size={48} />
              <span className="min-w-0 flex-1 text-sm text-ink-muted">
                Shared by <span className="font-medium text-ink group-hover:underline underline-offset-2">{listing.host.name?.trim() || "a member"}</span>
              </span>
              <span className="flex flex-col items-end gap-1">
                {listing.fairRentPledged && <PledgeMark />}
              </span>
            </Link>
          ) : (
            <div className="mt-6 flex items-center gap-3 border-y border-line py-4">
              <span className="min-w-0 flex-1 text-sm text-ink-muted">Shared by a member</span>
              <span className="flex flex-col items-end gap-1">
                {listing.fairRentPledged && <PledgeMark />}
              </span>
            </div>
          )}

          {listing.swapDestination && (
            <section aria-label="Swap possible" className="mt-6 max-w-xl border-2 border-petrol bg-[#FFFCF6] shadow-[4px_4px_0_var(--color-line-strong)]">
              <WindowTitleBar label="Swap possible" />
              <p className="break-words px-4 py-3 text-sm">The host would like to stay in {listing.swapDestination}.</p>
            </section>
          )}

          {listing.summary && (
            <p className="mt-6 max-w-prose text-[1.0625rem] leading-relaxed text-ink">{listing.summary}</p>
          )}

          {listing.description && (
            <section className="mt-8 max-w-prose">
              <h2 className="v6-h2">In the host&apos;s words.</h2>
              <p className="mt-3 whitespace-pre-wrap leading-relaxed text-ink-soft">
                {listing.description}
              </p>
            </section>
          )}

          <section className="mt-10">
            <h2 className="v6-h2">The basics</h2>
            <div className="mt-3 space-y-1.5 border-l border-line-strong pl-4 text-[0.9375rem] leading-relaxed">
              <p>{placeFacts.join(" · ")}</p>
              <p className="text-sm text-ink-muted">{stayConditions.join(" · ")}</p>
            </div>
          </section>

          <section className="mt-10">
            <h2 className="v6-h2">When it&apos;s free</h2>
            <p className="mt-1 text-sm text-ink-soft">
              As the host posted it. Dates marked &ldquo;maybe&rdquo; are worth asking about.
            </p>
            <div className="mt-4">
              <AvailabilityCalendar blocks={listing.blocks} flexibleDays={listing.flexibleDays} />
            </div>
          </section>

          <section className="mt-10">
            <h2 className="v6-h2">Where it is</h2>
            <p className="mt-1 text-sm text-ink-soft">The map shows the approximate area.</p>
            <div className="mt-3 h-64">
              <ListingMapPanel
                pins={[{
                  id: listing.id, lat: pin.lat, lng: pin.lng, title: listing.title,
                  pricePerNightCents: listing.pricePerNightCents, currency: listing.currency,
                }]}
              />
            </div>
          </section>
        </div>

        {/* Contact, not checkout: members arrange everything between them. */}
        <aside className="lg:sticky lg:top-6 lg:self-start space-y-4">
          <div className="border-t border-petrol pt-5 lg:border lg:border-line lg:p-5">
            <div className="hidden lg:block mb-4 pb-4 border-b border-line">{price}</div>
            {isOwner ? (
              <div className="flex items-center justify-between gap-4">
                <p className="text-sm text-ink-soft">This is your listing.</p>
                {listing.blocks.length > 0 && <Link href={`/listing/${listing.id}/edit`} className="btn btn-secondary">Edit</Link>}
              </div>
            ) : live ? (
              <>
                <ContactReveal listingId={listing.id} signedIn={Boolean(viewer)}
                               member={viewer ? isMember(viewer) : false}
                               onboardingAccepted={viewer ? hasAcceptedOnboarding(viewer) : false}
                               idCheckStatus={viewer?.idCheckStatus ?? "none"} />
                <p className="mt-4 text-xs text-ink-muted">
                  SimbaCasa doesn&apos;t take bookings or payments: you agree
                  dates, money and keys member to member.
                </p>
              </>
            ) : <p className="text-sm text-ink-muted">This home is no longer available.</p>}
          </div>

          <p className="text-xs leading-relaxed text-ink-muted">
            Everyone who posts is an approved member of the community. That isn&apos;t
            an official ID check and it doesn&apos;t tell you how someone will behave,
            so meet and agree things the way you normally would.
            {listing.fairRentPledged && " The Fair Rent Pledge is the host's own promise, not a price check by us."}
          </p>

          {viewer && !isOwner && (
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
              <p className="text-sm text-ink-muted">Does this price seem unfair?</p>
              <ReportButton listingId={listing.id} />
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
