import { listAccountDrafts } from "@/lib/account-drafts";
import { draftHref } from "@/lib/account-draft-types";
import { DeleteAccountDraft } from "@/components/delete-account-draft";
import { ListingInfoIcon } from "@/components/listing-info-icon";
import { OfferPhotoEditor } from "@/components/offer-photo-editor";
import { PostEditLink } from "@/components/post-edit-link";
import { postEditorHref } from "@/lib/my-posts-navigation";
import type { CoverFraming, PhotoFramings } from "@/lib/property-details";
import { IllustratedHomeOffer } from "@/components/illustrated-home-offer";
import { ManageSearchAlerts } from "@/components/search-alert-settings";
import { searchAlertOptions } from "@/lib/search-alert-settings";
import { SharePost } from "@/components/post-sharing";
import { shareablePosts, sharedPostPath } from "@/lib/shared-posts";
import { formatOpenEnded } from "@/lib/open-ended-availability";
import { formatAdvertisedPrice } from "@/lib/accommodation-cost";
import { ProfileSticker } from "@/components/profile-sticker";
import { coverPosition, propertyDetailsSchema } from "@/lib/property-details";
import { Notification } from "@/components/v6/notification";
import { listMemberArrangements } from "@/lib/home-sharing-experiences";
import { experiencesEnabled } from "@/lib/pilot-flags";
import { requireMarketplaceAdmission } from "@/lib/access";
import type { ReactNode } from "react";
import Image from "next/image";
import { inArray } from "drizzle-orm";
import { getDb, getSql } from "@/db";
import { LISTING_GRACE_DAYS } from "@/lib/listing-visibility-policy";
import { listingPhotos } from "@/db/schema";
import { ListingPhotograph } from "@/components/listing-photograph";
import { Icon } from "@/components/v3/kit";
import { photoUrl } from "@/lib/photos";
import { rentalDateRange } from "@/lib/dates";
import { todayInBerlin } from "@/lib/dates";
import { formatRequestedPeriods } from "@/lib/request-periods";
import { MyPostsBack } from "@/components/my-posts-back";
import { myPostsOrigin, withMyPostsOrigin } from "@/lib/my-posts-navigation";
import { homeTypeCopy } from "@/lib/home-type-copy";
import { MyPostsScene } from "./my-posts-scene";
import Link from "next/link";
import { redirect } from "next/navigation";
import { onboardingReady } from "@/lib/onboarding-progress";
import { currentUser } from "@/lib/session";
import { getListingsByHost } from "@/lib/listings";
import { MyListingActions } from "@/components/my-listing-actions";
import { ownSearchQuery } from "@/lib/own-search";
import { getRequestsBySeeker, effectiveStatus, isActiveRequest } from "@/lib/requests";
import { guestCandidates, reviewsToWrite } from "@/lib/stays";
import { feedbackToGive } from "@/lib/stay-feedback";
import { StayFeedbackForm } from "@/components/stay-feedback-form";
import { Avatar } from "@/components/avatar";
import { RequestActions } from "@/components/request-actions";
import { formatRate } from "@/lib/pricing";

export const dynamic = "force-dynamic";
export const metadata = { title: "My Posts · SimbaCasa" };

export default async function MyListingsPage({ searchParams }: { searchParams: Promise<{ feedback?: string; lang?: string; from?: string; searchAlerts?: string; searchAlert?: string }> }) {
  const [user, query] = await Promise.all([currentUser(), searchParams]);
  const from = myPostsOrigin(query.from);
  const linkMode = query.searchAlerts === "manage" || query.searchAlerts === "off" ? query.searchAlerts : undefined;
  const linkedId = typeof query.searchAlert === "string" && /^[1-9]\d*$/.test(query.searchAlert) ? query.searchAlert : undefined;
  const alertPath = linkMode ? `?searchAlerts=${linkMode}${linkedId ? `&searchAlert=${linkedId}#search-alert-${linkedId}` : "#my-posts-search"}` : "";
  const returnTo = withMyPostsOrigin(`/my-listings${alertPath}`, from);
  if (!user) redirect(`/sign-in?${new URLSearchParams({ next: returnTo })}`);

  requireMarketplaceAdmission(user, returnTo);

  const [listings, requests, toReview, feedback, { feedback: feedbackSent, lang }, drafts] = await Promise.all([
    getListingsByHost(user.id), getRequestsBySeeker(user.id), reviewsToWrite(user.id),
    feedbackToGive(user.id), query, listAccountDrafts(user.id),
  ]);
  const covers = listings.length ? await getDb().select({
    listingId: listingPhotos.listingId, key: listingPhotos.r2Key,
  }).from(listingPhotos).where(inArray(listingPhotos.listingId, listings.map(listing => listing.id)))
    .orderBy(listingPhotos.listingId, listingPhotos.sortOrder, listingPhotos.id) : [];
  const photosFor = Map.groupBy(covers, photo => photo.listingId);
  const now = new Date();
  const alerts = await searchAlertOptions(user);
  const today = todayInBerlin(now);
  const priority = (attention: boolean, active: boolean) => attention ? 0 : active ? 1 : 2;
  const offerPriority = (post: typeof listings[number]) => priority(
    !post.expired && post.status === "paused" && (post.pausedReason === "confirmation" || post.pausedReason === "pricing_review"),
    post.status === "published" && !post.expired,
  );
  const searchPriority = (post: typeof requests[number]) => {
    const status = effectiveStatus(post, today);
    return priority(status === "paused" && post.pausedReason === "confirmation", status === "open");
  };
  const arrangements = experiencesEnabled() && user.memberStatus === "member" ? await listMemberArrangements(user.id) : [];

  const language = lang === "de" ? "de" : "en";
  const graceLabel = listings.length || requests.length ? await listingMembershipVisibilityLabel(user.id, language, now) : null;
  const suggestedGuests = new Map(await Promise.all(
    listings.filter((listing) => listing.status === "published" && !listing.expired)
      .map(async (listing) => {
        const people = await guestCandidates(listing.id, user.id);
        return [listing.id, onboardingReady(user) ? people : people.map((person) => ({ ...person, telegramHandle: null }))] as const;
      }),
  ));

  const shareable = await shareablePosts(listings.map(post => post.id), requests.map(post => post.id));

  return (
    <div className="mx-auto max-w-4xl px-4 py-6 sm:px-6 sm:py-8">
      {from && <div className="mb-2"><MyPostsBack href={from} /></div>}
      <h1 className="v6-h1 mb-6 text-petrol">My Posts.</h1>
      {feedbackSent === "sent" && (
        <Notification tone="success" className="mb-8">Thank you. The SimbaCasa team will read it.</Notification>
      )}

      {arrangements.length > 0 && <details className="group mb-6">
        <summary className="btn btn-secondary inline-flex min-h-11 cursor-pointer items-center gap-2 [&::-webkit-details-marker]:hidden">
          <Image src="/landing/community-together.png" width={20} height={20} alt="" unoptimized className="[image-rendering:pixelated]" />
          Home sharing experiences
          <span aria-hidden="true" className="inline-block group-open:rotate-180">⌄</span>
        </summary>
        <Link href="/safe-home-sharing#safe-home-handover" className="v6-link inline-flex min-h-11 items-center text-sm">
          {language === "de" ? "Einzug, Auszug und Übergabe" : "Move-in, move-out and handover"}
        </Link>
        <ul className="space-y-2">{arrangements.map(arrangement => <li key={arrangement.id}>
          <Link className="v6-link inline-flex min-h-11 items-center" href={`/experiences/${arrangement.id}`}>{arrangement.title}</Link>
          <span className="ml-2 text-sm text-ink-muted">{arrangement.cancelled === arrangement.periods ? "Cancelled"
            : arrangement.cancelled ? "Some dates cancelled" : arrangement.end_day !== null && arrangement.end_day <= today ? "Stay ended" : "Confirmed"}</span>
        </li>)}</ul>
      </details>}
      {/* Private check-in after a stay: only the team sees the answers (docs/STAY_FEEDBACK.md). */}
      {feedback.length > 0 && (
        <section aria-label="After your stays" className="mb-12 space-y-3">
          {feedback.map((s) => {
            const name = s.other.name ?? "the other member";
            return (
              <article key={s.id} className="card p-4 sm:p-5">
                <div className="flex items-center gap-3">
                  <Avatar name={s.other.name} image={s.other.image} size={40} />
                  <div className="min-w-0">
                    <h2 className="display text-[1.375rem] leading-tight text-ink">How did the stay with {name} go?</h2>
                    <p className="text-sm text-ink-muted truncate">Arrangement for {s.listingTitle}</p>
                  </div>
                </div>
                <div className="mt-4"><StayFeedbackForm stayId={s.id} onSavedHref={withMyPostsOrigin("/my-listings?feedback=sent", from)} /></div>
              </article>
            );
          })}
        </section>
      )}

      {toReview.length > 0 && (
        <section className="mb-12">
          <h2 className="v3-title text-[clamp(1.75rem,1.4rem+1.4vw,2.25rem)]">Reviews to write</h2>
          <div className="mt-4 space-y-3">
            {toReview.map((s) => (
              <article key={s.id} className="card p-4">
                <div className="flex items-center gap-3">
                  <Avatar name={s.other.name} image={s.other.image} size={36} />
                  <div className="min-w-0">
                    <p className="font-medium truncate">{s.other.name ?? "The other member"}</p>
                    <p className="text-sm text-ink-soft truncate">
                      {s.asHost ? "Stayed at" : "Your stay at"} {s.listingTitle}
                    </p>
                  </div>
                </div>
                <Link href={withMyPostsOrigin(`/stays/${s.id}/review`, from)} className="btn btn-gold w-full mt-4">
                  Write a review
                </Link>
              </article>
            ))}
          </div>
        </section>
      )}

      <div className={`grid gap-4 sm:gap-5 ${listings.length === 0 && requests.length === 0 ? "md:grid-cols-2" : ""}`}>
        <MyPostsScene kind="offer" populated={listings.length > 0}>
          {listings.length > 0 && (
            <div className="mt-4 space-y-3">
              {listings.toSorted((a, b) => offerPriority(a) - offerPriority(b)).map(l => {
                const href = withMyPostsOrigin(`/listing/${l.id}`, from);
                const visible = l.status !== "draft";
                const autoPaused = l.status === "paused" && l.pausedReason === "confirmation";
                const grace = l.status === "published" && !l.expired && !l.launchEntitled ? graceLabel?.("offer", l.id) : null;
                const status = l.status === "hidden" ? (language === "de" ? "Beitrag ausgeblendet" : "Your post is currently hidden.") : l.status === "draft" ? "Draft"
                  : l.status === "taken" ? "Rented" : l.expired ? "Expired" : l.status === "archived" ? "Archived"
                    : l.pausedReason === "membership_expiry" && l.status === "paused" ? (language === "de" ? "Nach Mitgliedschaftsende ausgeblendet" : "Hidden after membership ended")
                    : autoPaused ? "Automatically paused" : l.status === "paused" ? "Paused by you"
                    : l.launchEntitled ? (language === "de" ? "Geschützter Startbeitrag" : "Protected launch post") : "Active";
                const dates = l.openEndedStartDay !== null ? formatOpenEnded(l.openEndedStartDay, l.minNights, language) : l.blocks.filter(block => block.endDay > today)
                  .map(block => rentalDateRange(block.startDay, block.endDay, language)).join(" · ");
                return <ManagedPost key={l.id} kind="offer" title={l.title} href={visible ? href : undefined}
                  city={l.city} country={l.country} cover={photosFor.get(l.id)?.[0]?.key}
                  photoEdit={l.status !== "hidden" ? { id: l.id, keepPhoto: l.status === "published", keys: (photosFor.get(l.id) ?? []).map(photo => photo.key), framing: l.propertyDetails?.coverFraming, framings: l.propertyDetails?.photoFramings } : undefined} position={coverPosition(l.propertyDetails?.coverFraming)} status={grace ?? status} attention={Boolean(grace || l.status === "paused" && !l.expired)}
                  details={[publicPlace(l.city, [l.neighbourhood]), homeTypeCopy[language].options[l.roomType]]}
                  price={l.pausedReason === "pricing_review" ? "Price review needed" : formatAdvertisedPrice(l, l.currency, language, true)}
                  dates={dates} extra={shareable.offer.has(l.id) && <SharePost path={sharedPostPath("offer", l.id)} title={l.title} detail={l.city} />}>
                  {l.status === "hidden" ? null : l.pausedReason === "pricing_review" && !l.expired ? (
                    <PostEditLink href={postEditorHref(`/listing/${l.id}`, from, "posts", language === "de")} className="btn btn-primary">Review price</PostEditLink>
                  ) : <MyListingActions from={from} id={l.id} status={l.status} fixedPrice={Boolean(l.fixedStayPrice)}
                    language={language} suggestedGuests={suggestedGuests.get(l.id)} blocks={l.blocks} openEnded={l.openEndedStartDay !== null} expired={l.expired} />}
                </ManagedPost>;
              })}
            </div>
          )}
          <Drafts kind="offer" drafts={drafts} />
        </MyPostsScene>

        <MyPostsScene kind="search" populated={requests.length > 0}>
          {requests.length > 0 && (
            <div className="mt-4 space-y-3">
              {requests.toSorted((a, b) => searchPriority(a) - searchPriority(b)).map(r => {
                const live = isActiveRequest(r);
                const status = effectiveStatus(r, today);
                const autoPaused = status === "paused" && r.pausedReason === "confirmation";
                const grace = status === "open" && !r.launchEntitled ? graceLabel?.("search", r.id) : null;
                const label = status === "paused" && r.pausedReason === "membership_expiry" ? (language === "de" ? "Nach Mitgliedschaftsende ausgeblendet" : "Hidden after membership ended")
                  : autoPaused ? "Automatically paused"
                  : status === "open" ? r.launchEntitled ? (language === "de" ? "Geschützter Startbeitrag" : "Protected launch post") : "Active"
                  : ({ paused: "Paused by you", expired: "Expired", found: "Found", closed: "Closed", hidden: language === "de" ? "Beitrag ausgeblendet" : "Your post is currently hidden." })[status];
                const budget = r.maxBudgetCents !== null && r.budgetPeriod
                  ? formatRate(r.maxBudgetCents, r.budgetPeriod, r.currency, language) : null;
                return <ManagedPost key={r.id} kind="search" title={`Looking for a home in ${r.city}`}
                  href={withMyPostsOrigin(`/requests/${r.id}`, from)} status={grace ?? label}
                  portrait={<ProfileSticker name={user.name?.trim() || "Your profile"} image={user.image} preferences={user.profileSticker} />}
                  attention={Boolean(grace || status === "paused")} price={budget} dates={formatRequestedPeriods(r, language)}
                  details={[publicPlace(r.city, r.areas), homeTypeCopy[language].options[r.roomType], `${r.guests} ${r.guests === 1 ? "person" : "people"}`]}
                  extra={<>
                    {shareable.search.has(r.id) && <SharePost path={sharedPostPath("search", r.id)} title={`Looking for a home in ${r.city}`} detail={r.city} />}
                    <ManageSearchAlerts id={r.id} options={alerts}
                      linkMode={linkedId ? linkedId === String(r.id) ? linkMode : undefined : r.matchNotificationTransport ? linkMode : undefined} initial={{ mode: r.matchNotificationMode, transport: r.matchNotificationTransport }} />
                    {live && <Link href={`/explore?${ownSearchQuery(r)}`} className="v6-link inline-flex min-h-11 items-center">See matching homes</Link>}
                  </>}>
                  {status !== "hidden" && <RequestActions management from={from} language={language} id={r.id} status={status}
                    openEnded={r.checkOut === null} flexible={Boolean(r.flexibleDuration)} coveredPeriods={r.coveredPeriods?.filter(period => period.endDay > today)} datesPassed={r.checkOut !== null && r.checkOut <= today} />}
                </ManagedPost>;
              })}
            </div>
          )}
          <Drafts kind="search" drafts={drafts} />
        </MyPostsScene>
      </div>
    </div>
  );
}

function Drafts({ kind, drafts }: { kind: "offer" | "search"; drafts: Awaited<ReturnType<typeof listAccountDrafts>> }) {
  const matching = drafts.filter(draft => draft.kind === kind);
  if (!matching.length) return null;
  const name = (value: unknown) => value && typeof value === "object" && "name" in value && typeof value.name === "string" ? value.name : "";
  return <section className="mt-5 space-y-3">
    <h3 className="text-xl text-petrol">Drafts</h3>
    {matching.map(draft => {
      const snapshot = draft.snapshot ?? {};
      const location = name(snapshot.addressCity) || name(snapshot.place) ||
        (typeof snapshot.cityHint === "string" ? snapshot.cityHint : typeof snapshot.suggestedCity === "string" ? snapshot.suggestedCity : "");
      const title = kind === "offer" && typeof snapshot.title === "string" && snapshot.title.trim()
        ? snapshot.title : kind === "search" && location ? `Looking for a home in ${location}` :
          kind === "offer" ? "Untitled Home Offer" : "Unfinished Home Search";
      const photo = Array.isArray(snapshot.photoKeys) && typeof snapshot.photoKeys[0] === "string" ? snapshot.photoKeys[0] : null;
      const framing = propertyDetailsSchema.shape.coverFraming.safeParse(
        snapshot.propertyDetails && typeof snapshot.propertyDetails === "object" && "coverFraming" in snapshot.propertyDetails
          ? snapshot.propertyDetails.coverFraming : undefined);
      return <article key={draft.id} className="flex min-w-0 flex-wrap items-start gap-3 border border-line bg-paper p-3">
        {photo ? <Image alt="" width={100} height={75} unoptimized src={photoUrl(photo, 400)}
          className="aspect-[4/3] w-20 shrink-0 object-cover" style={{ objectPosition: coverPosition(framing.data) }} /> : <PostIcon kind={kind} />}
        <div className="min-w-0 flex-1 [overflow-wrap:anywhere]">
          <h4 className="text-lg text-petrol">{title}</h4>
          {location && <p className="text-sm">{location}</p>}
          <p className="text-sm text-ink-muted">Not published · Last edited <time dateTime={draft.updatedAt.toISOString()}>
            {new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeZone: "Europe/Berlin" }).format(draft.updatedAt)}
          </time></p>
          <div className="mt-2 flex flex-wrap items-center gap-x-3">
            <Link href={draftHref(kind, draft.id)} prefetch={false} className="btn btn-primary">Continue editing</Link>
            <DeleteAccountDraft id={draft.id} version={draft.version} />
          </div>
        </div>
      </article>;
    })}
  </section>;
}

function publicPlace(city: string, areas: (string | null)[]) {
  return [city, ...areas.filter(area => area && area.toLowerCase() !== city.toLowerCase())].join(", ");
}

function PostIcon({ kind }: { kind: "offer" | "search" }) {
  return <Image alt="" width={32} height={32} unoptimized
    src={kind === "offer" ? "/landing/welcome-house.png" : "/icons/navigation/explore.png"}
    className="size-8 shrink-0 object-contain [image-rendering:pixelated]" />;
}

function ManagedPost({ kind, title, href, cover, city, country, position, photoEdit, status, attention, details, price, dates, extra, portrait, children }: {
  kind: "offer" | "search"; title: string; href?: string; cover?: string; city?: string; country?: string; position?: string; status: string; attention: boolean;
  photoEdit?: { id: number; keepPhoto: boolean; keys: string[]; framing?: CoverFraming | null; framings?: PhotoFramings };
  details: string[]; price: string | null; dates: string; portrait?: ReactNode; extra?: ReactNode; children: ReactNode;
}) {
  const visual = portrait ?? (kind === "offer" ? <div className="block border border-line bg-paper p-1 pb-2.5 shadow-sm">
    {cover ? <ListingPhotograph src={photoUrl(cover, 400)} position={position} className="block aspect-[4/3] w-full object-cover" />
      : <IllustratedHomeOffer city={city} country={country} compact />}
  </div> : <span className="grid aspect-square place-items-center border border-line bg-background"><PostIcon kind={kind} /></span>);
  return <article className="pinned-listing border border-petrol/55 bg-paper p-3 pt-5 shadow-[2px_2px_0_var(--color-line-strong)] sm:p-4">
    <div className={`grid items-start gap-3 sm:gap-4 ${kind === "offer" ? "grid-cols-[clamp(4.3125rem,22vw,8.625rem)_minmax(0,1fr)]" : "grid-cols-[clamp(3.75rem,19vw,7.5rem)_minmax(0,1fr)]"}`}>
      {photoEdit ? <OfferPhotoEditor id={photoEdit.id} photoKeys={photoEdit.keys} keepPhoto={photoEdit.keepPhoto} framing={photoEdit.framing} framings={photoEdit.framings} city={city} country={country}>{visual}</OfferPhotoEditor>
        : href ? <Link href={href} aria-label={`View ${title}`}>{visual}</Link> : visual}
      <div className="min-w-0">
        <p className={`inline-flex items-center gap-1 text-xs ${attention ? "text-flexible" : status === "Active" ? "text-petrol" : "text-ink-muted"}`}>
          <Icon name={attention ? "calendar" : status === "Active" ? "verified" : "room"} className="size-3.5" />{status}
        </p>
        <h3 className="v6-h2 listing-preview-title text-petrol">
          {href ? <Link href={href} className="hover:underline underline-offset-2">{title}</Link> : title}
        </h3>
        <p className="mt-1 text-sm text-ink-muted">{details.join(" · ")}</p>
        {price && <p className="mt-1 text-sm font-semibold monetary-amount text-petrol">{price}</p>}
        {dates && <p className="mt-1 flex items-start gap-1.5 text-sm text-ink-muted">
          <ListingInfoIcon name="dates" />{dates}
        </p>}
      </div>
    </div>
    <div className="mt-3 flex flex-wrap items-start gap-x-3 gap-y-1">
      <div className="min-w-0">{children}</div>
      {href && <Link href={href} className="v6-link inline-flex min-h-11 items-center text-sm">View post ›</Link>}
    </div>
    {extra && <div className="mt-2">{extra}</div>}
  </article>;
}

async function listingMembershipVisibilityLabel(userId: string, language: "en" | "de", now: Date) {
  const referenceTime = now.toISOString();
  const rows = await getSql()<{ kind: "offer" | "search"; post_id: number; ends_at: Date | null }[]>`
    SELECT DISTINCT e.kind, e.post_id, paid.ends_at
    FROM listing_publication_entitlements e
    CROSS JOIN LATERAL (
      SELECT max(p.ends_at) AS ends_at FROM publishing_memberships p
      WHERE p.user_id = e.user_id AND p.starts_at <= ${referenceTime}::timestamptz
    ) paid
    WHERE e.user_id = ${userId} AND e.source IN ('paid', 'grace')
      AND (paid.ends_at <= ${referenceTime}::timestamptz OR paid.ends_at IS NULL)
  `;
  const format = new Intl.DateTimeFormat(language === "de" ? "de-DE" : "en-GB", {
    dateStyle: "medium", timeZone: "Europe/Berlin",
  });
  const ends = new Map(rows.map(row => [`${row.kind}:${row.post_id}`, row.ends_at ? new Date(row.ends_at.getTime() + LISTING_GRACE_DAYS * 86_400_000) : null]));
  return (kind: "offer" | "search", id: number) => {
    const key = `${kind}:${id}`;
    if (!ends.has(key)) return null;
    const end = ends.get(key);
    if (!end || end <= now) return language === "de" ? "Nach Mitgliedschaftsende ausgeblendet" : "Hidden after membership ended";
    return language === "de" ? `Wird am ${format.format(end)} ausgeblendet` : `Will be hidden on ${format.format(end)}`;
  };
}
