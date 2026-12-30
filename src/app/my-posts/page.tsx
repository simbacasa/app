import { freePostingText, LAUNCH_POST_EDITS } from "@/lib/launch-copy";
import { listAccountDrafts } from "@/lib/account-drafts";
import { draftHref, draftsAnchor } from "@/lib/account-draft-types";
import { DeleteAccountDraft } from "@/components/delete-account-draft";
import { ListingInfoIcon } from "@/components/listing-info-icon";
import { PostEditLink } from "@/components/post-edit-link";
import { postEditorHref } from "@/lib/my-posts-navigation";
import { IllustratedHomeOffer } from "@/components/illustrated-home-offer";
import { ManageSearchAlerts } from "@/components/search-alert-settings";
import { searchAlertOptions } from "@/lib/search-alert-settings";
import { ShareOwnPost } from "@/components/post-sharing";
import { shareablePosts } from "@/lib/shared-posts";
import { formatOpenEnded } from "@/lib/open-ended-availability";
import { formatAdvertisedPrice } from "@/lib/accommodation-cost";
import { ProfileSticker } from "@/components/profile-sticker";
import { coverPosition, propertyDetailsSchema } from "@/lib/property-details";
import { Notification } from "@/components/v6/notification";
import { ExperiencesToDo, MyPostExperiences } from "@/components/my-post-experiences";
import { StayQuestions } from "@/components/stay-questions";
import { openClaims } from "@/lib/stay-claims";
import { openOutcomeQuestions } from "@/lib/post-outcomes";
import { listMemberArrangements } from "@/lib/home-sharing-experiences";
import { requireMarketplaceAdmission } from "@/lib/access";
import type { ReactNode } from "react";
import Image from "next/image";
import { inArray } from "drizzle-orm";
import { getDb } from "@/db";
import { listingMembershipVisibilityLabel } from "@/lib/listing-membership-label";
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
import { MyPostsSection, OtherKindTile } from "./my-posts-section";
import { MyPostsAnimation } from "./my-posts-animation";
import { NextStep, NextSteps, nextStepTile } from "@/components/next-step-tile";
import { RecordOwnStay } from "@/components/record-own-stay";
import { PageLink as Link } from "@/components/v6/page-navigation-loading";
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

export default async function MyPostsPage({ searchParams }: { searchParams: Promise<{ feedback?: string; lang?: string; from?: string; searchAlerts?: string; searchAlert?: string }> }) {
  const [user, query] = await Promise.all([currentUser(), searchParams]);
  const from = myPostsOrigin(query.from);
  const linkMode = query.searchAlerts === "manage" || query.searchAlerts === "off" ? query.searchAlerts : undefined;
  const linkedId = typeof query.searchAlert === "string" && /^[1-9]\d*$/.test(query.searchAlert) ? query.searchAlert : undefined;
  const alertPath = linkMode ? `?searchAlerts=${linkMode}${linkedId ? `&searchAlert=${linkedId}#search-alert-${linkedId}` : "#my-posts-search"}` : "";
  const returnTo = withMyPostsOrigin(`/my-posts${alertPath}`, from);
  if (!user) redirect(`/sign-in?${new URLSearchParams({ next: returnTo })}`);

  requireMarketplaceAdmission(user, returnTo);

  const now = new Date();
  const { feedback: feedbackSent, lang } = query;
  const language = lang === "de" ? "de" : "en";
  const [listings, requests, toReview, feedback, drafts, alerts, arrangements, claims, outcomes] = await Promise.all([
    getListingsByHost(user.id), getRequestsBySeeker(user.id), reviewsToWrite(user.id),
    feedbackToGive(user.id), listAccountDrafts(user.id), searchAlertOptions(user),
    user.memberStatus === "member" ? listMemberArrangements(user.id, onboardingReady(user)) : [],
    onboardingReady(user) ? openClaims(user.id, now) : [],
    onboardingReady(user) ? openOutcomeQuestions(user.id) : [],
  ]);
  const offerIds = listings.map(listing => listing.id);
  const searchIds = requests.map(request => request.id);
  const [covers, graceLabel, guestEntries, shareable] = await Promise.all([
    offerIds.length ? getDb().select({
      listingId: listingPhotos.listingId, key: listingPhotos.r2Key,
    }).from(listingPhotos).where(inArray(listingPhotos.listingId, offerIds))
      .orderBy(listingPhotos.listingId, listingPhotos.sortOrder, listingPhotos.id) : [],
    offerIds.length || searchIds.length ? listingMembershipVisibilityLabel(user.id, language, now) : null,
    Promise.all(listings.filter(listing => listing.status === "published" && !listing.expired)
      .map(async listing => {
        return [listing.id, await guestCandidates(listing.id, user.id)] as const;
      })),
    shareablePosts(offerIds, searchIds),
  ]);
  const photosFor = Map.groupBy(covers, photo => photo.listingId);
  const suggestedGuests = new Map(guestEntries);
  const today = todayInBerlin(now);
  const freePosting = freePostingText(language, now);
  const hasLaunchPost = listings.some(post => post.launchEntitled && ["published", "paused"].includes(post.status) && !post.expired)
    || requests.some(post => post.launchEntitled && ["open", "paused"].includes(effectiveStatus(post, today)));
  const priority = (attention: boolean, active: boolean) => attention ? 0 : active ? 1 : 2;
  const offerPriority = (post: typeof listings[number]) => priority(
    !post.expired && post.status === "paused" && (post.pausedReason === "confirmation" || post.pausedReason === "pricing_review"),
    post.status === "published" && !post.expired,
  );
  // An alert's link names its search. Without one, only a single search with alerts can be meant.
  const withAlerts = requests.filter(request => request.matchNotificationTransport);
  const openAlerts = !linkMode ? undefined : linkedId ? Number(linkedId) : withAlerts.length === 1 ? withAlerts[0].id : undefined;
  const searchPriority = (post: typeof requests[number]) => {
    const status = effectiveStatus(post, today);
    return priority(status === "paused" && post.pausedReason === "confirmation", status === "open");
  };
  const kinds = (["offer", "search"] as const).filter(kind =>
    (kind === "offer" ? listings : requests).length > 0 || drafts.some(draft => draft.kind === kind));
  const canAddStay = onboardingReady(user);
  const hasStays = arrangements.some(arrangement => arrangement.cancelled !== arrangement.periods);
  // One scene for the page. The ones that fit this member take turns, a new one each day.
  const scenes = [...(kinds.length ? kinds : ["offer", "search"] as const), ...(arrangements.length ? ["experience"] as const : [])];
  // Each tile sits with what it belongs to. Without a stay to show there is no section for "Add your stay" yet.
  const otherKind = kinds.length === 1 && <OtherKindTile kind={kinds[0] === "offer" ? "search" : "offer"} />;
  const addStay = canAddStay && <RecordOwnStay />;
  const handover = hasStays && <Link href="/safe-home-sharing#safe-home-handover" className={nextStepTile}>
    <NextStep picture="handover" label="Handover guide" question="Moving in or out?" />
  </Link>;
  return (
    <div className="mx-auto max-w-4xl px-4 py-6 sm:px-6 sm:py-8 lg:max-w-6xl [--post-photo:clamp(4.3125rem,22vw,8.625rem)]">
      {from && <div className="mb-2"><MyPostsBack href={from} /></div>}
      <div className="mb-6 lg:mb-10 lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] lg:items-center lg:gap-12">
        <div className="mb-6 lg:mb-0">
          <h1 className="v6-h1 text-petrol">My Posts.</h1>
          {(freePosting || hasLaunchPost) && <p className="mt-2 max-w-prose text-sm text-ink-muted">
            {freePosting ?? LAUNCH_POST_EDITS[language]}
          </p>}
        </div>
        <MyPostsAnimation kind={scenes[today % scenes.length]} compact />
      </div>
      {feedbackSent === "sent" && (
        <Notification tone="success" className="mb-8">Thank you. The SimbaCasa team will read it.</Notification>
      )}

      <StayQuestions claims={claims} outcomes={outcomes} />
      <ExperiencesToDo arrangements={arrangements} locale={language} />
      {/* Private check-in after a stay: only the team sees the answers (docs/STAY_FEEDBACK.md). */}
      {feedback.length > 0 && (
        <section aria-label="After your stays" className="mb-12 space-y-3">
          {feedback.map((s) => {
            const name = s.other.name ?? "the other member";
            return (
              <article key={s.id} className="border-b border-line-strong pb-5">
                <div className="flex items-center gap-3">
                  <Avatar name={s.other.name} image={s.other.image} size={40} />
                  <div className="min-w-0">
                    <h2 className="display text-[1.375rem] leading-tight text-ink">How did the stay with {name} go?</h2>
                    <p className="text-sm text-ink-muted truncate">Arrangement for {s.listingTitle}</p>
                  </div>
                </div>
                <div className="mt-4"><StayFeedbackForm stayId={s.id} onSavedHref={withMyPostsOrigin("/my-posts?feedback=sent", from)} /></div>
              </article>
            );
          })}
        </section>
      )}

      {toReview.length > 0 && (
        <section className="mb-12">
          <h2 className="v3-title text-[clamp(1.75rem,1.4rem+1.4vw,2.25rem)]">Reviews to write</h2>
          <div className="mt-4 space-y-5">
            {toReview.map((s) => (
              <article key={s.id} className="max-w-xl">
                <div className="flex items-center gap-3">
                  <Avatar name={s.other.name} image={s.other.image} size={36} />
                  <div className="min-w-0">
                    <p className="font-medium truncate">{s.other.name ?? "The other member"}</p>
                    <p className="text-sm text-ink-soft truncate">
                      {s.asHost ? "Stayed at" : "Your stay at"} {s.listingTitle}
                    </p>
                  </div>
                </div>
                <Link href={withMyPostsOrigin(`/stays/${s.id}/review`, from)} className="btn btn-primary mt-3">
                  Write a review
                </Link>
              </article>
            ))}
          </div>
        </section>
      )}

      <div className={kinds.length === 1 ? withTiles : ""}>
        <div className={`grid gap-10 lg:gap-x-12 ${kinds.length === 1 ? kinds[0] === "offer" ? "lg:[--post-photo:15rem]" : "lg:[--post-photo:10.5rem]" : "md:grid-cols-2"}`}>
          {(!kinds.length || kinds.includes("offer")) && <MyPostsSection kind="offer" populated={kinds.includes("offer")}>
            {listings.length > 0 && (
              <div className="-mb-5 divide-y divide-line-strong">
                {listings.toSorted((a, b) => offerPriority(a) - offerPriority(b)).map(l => {
                  const href = withMyPostsOrigin(`/listing/${l.id}`, from);
                  const visible = l.status !== "draft";
                  const autoPaused = l.status === "paused" && l.pausedReason === "confirmation";
                  const grace = l.status === "published" && !l.expired && !l.launchEntitled ? graceLabel?.("offer", l.id) : null;
                  const status = l.status === "hidden" ? (language === "de" ? "Beitrag ausgeblendet" : "Your post is currently hidden.") : l.status === "draft" ? "Draft"
                    : l.status === "taken" ? "Rented" : l.expired ? "Expired" : l.status === "archived" ? "Archived"
                      : l.pausedReason === "membership_expiry" && l.status === "paused" ? (language === "de" ? "Nach Mitgliedschaftsende ausgeblendet" : "Hidden after membership ended")
                      : autoPaused ? "Automatically paused" : l.status === "paused" ? "Paused by you"
                      : "Active";
                  const dates = l.openEndedStartDay !== null ? formatOpenEnded(l.openEndedStartDay, l.minNights, language) : l.blocks.filter(block => block.endDay > today)
                    .map(block => rentalDateRange(block.startDay, block.endDay, language)).join(" · ");
                  return <ManagedPost key={l.id} kind="offer" title={l.title} href={visible ? href : undefined}
                    city={l.city} country={l.country} cover={photosFor.get(l.id)?.[0]?.key}
                    position={coverPosition(l.propertyDetails?.coverFraming)} status={grace ?? status} attention={Boolean(grace || l.status === "paused" && !l.expired)}
                    details={[publicPlace(l.city, [l.neighbourhood]), homeTypeCopy[language].options[l.roomType]]}
                    price={l.pausedReason === "pricing_review" ? "Price review needed" : formatAdvertisedPrice(l, l.currency, language, true)}
                    dates={dates}>
                    {l.status === "hidden" ? null : l.pausedReason === "pricing_review" && !l.expired ? (
                      <PostEditLink href={postEditorHref(`/listing/${l.id}`, from, "posts", language === "de")} className="btn btn-primary">Review price</PostEditLink>
                    ) : <MyListingActions share={shareable.offer.has(l.id) && <ShareOwnPost kind="offer" id={l.id} title={l.title} detail={l.city} isPublic={shareable.offer.get(l.id)!} />} from={from} id={l.id} status={l.status} fixedPrice={Boolean(l.fixedStayPrice)}
                      language={language} suggestedGuests={suggestedGuests.get(l.id)} blocks={l.blocks} openEnded={l.openEndedStartDay !== null} expired={l.expired} />}
                  </ManagedPost>;
                })}
              </div>
            )}
            <Drafts kind="offer" drafts={drafts} below={listings.length > 0} />
          </MyPostsSection>}

          {(!kinds.length || kinds.includes("search")) && <MyPostsSection kind="search" populated={kinds.includes("search")}>
            {requests.length > 0 && (
              <div className="-mb-5 divide-y divide-line-strong">
                {requests.toSorted((a, b) => searchPriority(a) - searchPriority(b)).map(r => {
                  const live = isActiveRequest(r);
                  const status = effectiveStatus(r, today);
                  const autoPaused = status === "paused" && r.pausedReason === "confirmation";
                  const grace = status === "open" && !r.launchEntitled ? graceLabel?.("search", r.id) : null;
                  const label = status === "paused" && r.pausedReason === "membership_expiry" ? (language === "de" ? "Nach Mitgliedschaftsende ausgeblendet" : "Hidden after membership ended")
                    : autoPaused ? "Automatically paused"
                    : status === "open" ? "Active"
                    : ({ paused: "Paused by you", expired: "Expired", found: "Found", closed: "Closed", hidden: language === "de" ? "Beitrag ausgeblendet" : "Your post is currently hidden." })[status];
                  const budget = r.maxBudgetCents !== null && r.budgetPeriod
                    ? formatRate(r.maxBudgetCents, r.budgetPeriod, r.currency, language) : null;
                  return <ManagedPost key={r.id} kind="search" title={`Looking for a home in ${r.city}`}
                    href={withMyPostsOrigin(`/requests/${r.id}`, from)} status={grace ?? label}
                    portrait={<ProfileSticker name={user.name?.trim() || "Your profile"} image={user.image} preferences={user.profileSticker} />}
                    attention={Boolean(grace || status === "paused")} price={budget} dates={formatRequestedPeriods(r, language)}
                    details={[publicPlace(r.city, r.areas), homeTypeCopy[language].options[r.roomType], `${r.guests} ${r.guests === 1 ? "person" : "people"}`]}
                    extra={<>
                      {live && <Link href={`/explore?${ownSearchQuery(r)}`} className="v6-link inline-flex min-h-11 items-center gap-1.5 !font-retro text-lg">
                        <Image src="/icons/navigation/explore.png" alt="" width={24} height={24} unoptimized className="size-6 object-contain [image-rendering:pixelated]" />Matching homes
                      </Link>}
                      {(live || status === "paused" || r.matchNotificationTransport) && <ManageSearchAlerts id={r.id} options={alerts}
                        search={[r.city, formatRequestedPeriods(r, language)].filter(Boolean).join(" · ")}
                        resting={status !== "open"} startOpen={openAlerts === r.id}
                        initial={{ mode: r.matchNotificationMode, transport: r.matchNotificationTransport }} />}
                    </>}>
                    {status !== "hidden" && <RequestActions management share={shareable.search.has(r.id) && <ShareOwnPost kind="search" id={r.id} title={`Looking for a home in ${r.city}`} detail={r.city} isPublic={shareable.search.get(r.id)!} />} from={from} language={language} id={r.id} status={status}
                      openEnded={r.checkOut === null} flexible={Boolean(r.flexibleDuration)} coveredPeriods={r.coveredPeriods?.filter(period => period.endDay > today)} datesPassed={r.checkOut !== null && r.checkOut <= today} />}
                  </ManagedPost>;
                })}
              </div>
            )}
            <Drafts kind="search" drafts={drafts} below={requests.length > 0} />
          </MyPostsSection>}
        </div>
        <NextSteps tiles={[otherKind, !arrangements.length && addStay]} beside={kinds.length === 1} className="mt-8" />
      </div>
      {arrangements.length > 0 && <div className={`mt-10 lg:mt-14 ${withTiles}`}>
        <MyPostExperiences arrangements={arrangements} locale={language} today={today} />
        <NextSteps tiles={[addStay, handover]} beside className="mt-4" />
      </div>}
    </div>
  );
}

function Drafts({ kind, drafts, below }: { below: boolean; kind: "offer" | "search"; drafts: Awaited<ReturnType<typeof listAccountDrafts>> }) {
  const matching = drafts.filter(draft => draft.kind === kind);
  if (!matching.length) return null;
  const name = (value: unknown) => value && typeof value === "object" && "name" in value && typeof value.name === "string" ? value.name : "";
  return <section id={draftsAnchor[kind]} aria-label="Drafts" className={`-mb-5 scroll-mt-6 divide-y divide-line-strong ${below ? "mt-5 border-t border-line-strong" : ""}`}>
    {matching.map(draft => {
      const snapshot = draft.snapshot ?? {};
      const location = name(snapshot.addressCity) || name(snapshot.place) ||
        (typeof snapshot.cityHint === "string" ? snapshot.cityHint : typeof snapshot.suggestedCity === "string" ? snapshot.suggestedCity : "");
      const title = kind === "offer" && typeof snapshot.title === "string" && snapshot.title.trim()
        ? snapshot.title : kind === "search" && location ? `Looking for a home in ${location}` :
          kind === "offer" ? "Untitled home offer" : "Unfinished home search";
      const photo = Array.isArray(snapshot.photoKeys) && typeof snapshot.photoKeys[0] === "string" ? snapshot.photoKeys[0] : null;
      const framing = propertyDetailsSchema.shape.coverFraming.safeParse(
        snapshot.propertyDetails && typeof snapshot.propertyDetails === "object" && "coverFraming" in snapshot.propertyDetails
          ? snapshot.propertyDetails.coverFraming : undefined);
      return <article key={draft.id} className="py-5">
        <div className={postGrid}>
          {photo ? <Image alt="" width={100} height={75} unoptimized src={photoUrl(photo, 400)}
            className="aspect-[4/3] w-full object-cover" style={{ objectPosition: coverPosition(framing.data) }} />
            : <span className="grid aspect-[4/3] w-full place-items-center border border-line-strong"><PostIcon kind={kind} /></span>}
          <div className="min-w-0 [overflow-wrap:anywhere]">
            <p className="text-xs text-ink-muted">Draft · Last edited <time dateTime={draft.updatedAt.toISOString()}>
              {new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "Europe/Berlin" }).format(draft.updatedAt)}
            </time></p>
            <h3 className="v6-h3 text-petrol">{title}</h3>
            <div className="flex flex-wrap items-center gap-x-5">
              <Link href={draftHref(kind, draft.id)} prefetch={false} className="v6-link inline-flex min-h-11 items-center text-sm">Continue editing</Link>
              <DeleteAccountDraft id={draft.id} version={draft.version} />
            </div>
          </div>
        </div>
      </article>;
    })}
  </section>;
}

const postGrid = "grid grid-cols-[var(--post-photo)_minmax(0,1fr)] items-start gap-x-3 sm:gap-x-4";
/** On a wide screen the tiles stand beside what they belong to. */
const withTiles = "lg:grid lg:grid-cols-[minmax(0,1fr)_17rem] lg:gap-x-12";

function publicPlace(city: string, areas: (string | null)[]) {
  return [city, ...areas.filter(area => area && area.toLowerCase() !== city.toLowerCase())].join(", ");
}

function PostIcon({ kind }: { kind: "offer" | "search" }) {
  return <Image alt="" width={32} height={32} unoptimized
    src={kind === "offer" ? "/landing/welcome-house.png" : "/icons/navigation/explore.png"}
    className="size-8 shrink-0 object-contain [image-rendering:pixelated]" />;
}

function ManagedPost({ kind, title, href, cover, city, country, position, status, attention, details, price, dates, extra, portrait, children }: {
  kind: "offer" | "search"; title: string; href?: string; cover?: string; city?: string; country?: string; position?: string; status: string; attention: boolean;
  details: string[]; price: string | null; dates: string; portrait?: ReactNode; extra?: ReactNode; children: ReactNode;
}) {
  const visual = portrait ?? (kind === "offer" ? <div className="block border border-line bg-paper p-1 pb-2.5 shadow-sm">
    {cover ? <ListingPhotograph src={photoUrl(cover, 400)} position={position} className="block aspect-[4/3] w-full object-cover" />
      : <IllustratedHomeOffer city={city} country={country} compact />}
  </div> : <span className="grid aspect-square place-items-center border border-line-strong"><PostIcon kind={kind} /></span>);
  return <article className={`${postGrid} py-5 sm:grid-rows-[auto_1fr]`}>
    <div className="min-w-0 sm:row-span-2">
      {href ? <Link href={href} tabIndex={-1} aria-hidden="true">{visual}</Link> : visual}
    </div>
    <div className="relative min-w-0">
      <p className={`inline-flex items-center gap-1 text-xs ${attention ? "text-flexible" : status.startsWith("Active") ? "text-petrol" : "text-ink-muted"}`}>
        <Icon name={attention ? "calendar" : status.startsWith("Active") ? "verified" : "room"} className="size-3.5" />{status}
      </p>
      <h3 className="v6-h3 listing-preview-title text-petrol">
        {href ? <Link href={href} className="underline-offset-2 after:absolute after:inset-0 hover:underline">{title}</Link> : title}
      </h3>
      <p className="mt-1 text-sm text-ink-muted">{details.join(" · ")}</p>
      {price && <p className="mt-1 flex items-start gap-1.5 text-sm font-semibold monetary-amount text-petrol">
        <ListingInfoIcon name="money" />{price}
      </p>}
      {dates && <p className="mt-1 flex items-start gap-1.5 text-sm text-ink-muted">
        <ListingInfoIcon name="dates" />{dates}
      </p>}
    </div>
    <div className="col-span-2 mt-3 min-w-0 sm:col-span-1 sm:col-start-2">
      {children}
      {extra && <div className="mt-1 flex flex-wrap items-center justify-between gap-x-6 sm:justify-start">{extra}</div>}
    </div>
  </article>;
}
