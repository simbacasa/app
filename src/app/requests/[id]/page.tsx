import { ShareOwnPost, SharePost } from "@/components/post-sharing";
import { activeSharedPostOwner, shareablePosts, sharedPostPath } from "@/lib/shared-posts";
import { neighbourhoodFitReason } from "@/lib/neighbourhood-fit";
import { matchConfirmationReasons } from "@/lib/match-certainty";
import { exchangeRateSnapshot } from "@/lib/frankfurter-rates";
import { HomeSwapIndicator } from "@/components/home-swap-indicator";
import { HiddenPostNotice } from "@/components/hidden-post-notice";
import { ReportButton } from "@/components/report-button";
import { completedExperienceCount } from "@/lib/home-sharing-experiences";
import { amenityLabels } from "@/lib/property-details";
import { requireNotBlocked, requireVerifiedMarketplace } from "@/lib/access";
import { PostEditLink } from "@/components/post-edit-link";
import { postEditorHref, withMyPostsOrigin } from "@/lib/my-posts-navigation";
import { totalBudgetForStay } from "@/lib/pricing";
import { formatFlexibleDuration } from "@/lib/flexible-search";
import { OpenEndedMatches } from "@/components/open-ended-matches";
import { formatRequestedPeriods, requestPeriods } from "@/lib/request-periods";
import { PreviewContactRow } from "@/components/member-contact-row";
import type { User } from "@/db/schema";
import { TermsGroup } from "@/components/terms-group";
import { ListingFacts, ListingStory, type OverviewFact } from "@/components/listing-overview";
import { listingDateRange, listingDetailCopy, listingDetailRate } from "@/lib/listing-detail-copy";
import { MembershipEndedNotice } from "@/components/membership-ended-notice";
import { NavTab } from "@/components/v6/nav-tab";
import { canSeeNames } from "@/lib/access";
import { PostUnavailable } from "@/components/post-unavailable";
import { BesideTitle, SaveButton, SavedPosts } from "@/components/saved-posts";
import { savedPostKey } from "@/lib/saved-post-key";
import { savedKeys } from "@/lib/saved-posts";
import { BackLink } from "@/components/v6/back-link";
import { notFound, redirect } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import { Moment } from "@/components/v6/moment";
import { getPublicProfile } from "@/lib/members";
import { answeredProfilePrompts } from "@/lib/profile-prompts";
import { ProfileQuestions } from "@/components/profile-questions";
import { ProfileSticker } from "@/components/profile-sticker";
import styles from "@/components/listing-spread.module.css";
import { ContactReveal } from "@/components/contact-reveal";
import { hasAcceptedOnboarding } from "@/lib/onboarding-progress";
import { currentUser, isMember } from "@/lib/session";
import { getRequest, getActiveMemberSearch, getActiveSearchForDetail, effectiveStatus, requestToSearch } from "@/lib/requests";
import { isOwnPublishedListing } from "@/lib/swap";
import { hostsForListings, runSearch } from "@/lib/search";
import { todayInBerlin } from "@/lib/dates";
import { ListingCard, NearMissCard } from "@/components/listing-card";
import { RequestActions } from "@/components/request-actions";
import { RequestStatusBadge } from "@/components/request-status-badge";
import { FitMeter, FitReasons } from "@/components/listing-card";
import { bestPersonFit, type DetailFit } from "@/lib/detail-fit";
import { criteriaForListing } from "@/lib/people-search";
import { getListingsByHost } from "@/lib/listings";
import { keepTogether } from "@/lib/keep-together";

export const dynamic = "force-dynamic";
export const metadata = { title: "Home search · SimbaCasa" };

export default async function RequestPage({ params, searchParams }: {
  params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const id = Number((await params).id);
  const sp = await searchParams;
  const from = sp.from;
  const locale: "en" | "de" = sp.lang === "de" ? "de" : "en";
  const justPosted = sp.posted === "1";
  const viewer = await currentUser();
  if (!Number.isInteger(id)) notFound();
  if (!viewer) redirect(`/sign-in?${new URLSearchParams({ next: withMyPostsOrigin(`/requests/${id}`, from) })}`);
  requireNotBlocked(viewer, withMyPostsOrigin(`/requests/${id}`, from), locale === "de");
  requireVerifiedMarketplace(viewer, withMyPostsOrigin(`/requests/${id}`, from), locale === "de");
  const existing = await getRequest(id);
  const isOwner = existing !== null && existing.seekerId === viewer?.id;
  const showMemberDetails = Boolean(viewer);
  const request = isOwner ? existing : await getActiveSearchForDetail(id);
  if (!request) return <PostUnavailable kind="search" />;
  const shareable = !isOwner && Boolean(await activeSharedPostOwner("search", id));
  const ownSharing = isOwner ? (await shareablePosts([], [id])).search.get(id) : undefined;

  let match: { fit: DetailFit; home: { id: string | number; title: string } } | null = null;
  if (!isOwner && viewer.idCheckStatus === "verified" && await getActiveMemberSearch(id)) {
    const homes = (await getListingsByHost(viewer.id).catch(() => []))
      .filter(home => home.status === "published" && !home.expired && (home.blocks.length > 0 || home.openEndedStartDay !== null));
    const rates = request.maxBudgetCents !== null && homes.some(home => home.currency !== request.currency) ? await exchangeRateSnapshot() : null;
    match = bestPersonFit(request, homes, criteriaForListing, locale, rates);
  }

  const de = locale === "de";
  const sharedProfile = !isOwner && canSeeNames(viewer) ? await getPublicProfile(request.seekerId) : null;
  const seeker = isOwner ? viewer
    : sharedProfile?.memberStatus === "member" && !sharedProfile.isBanned ? sharedProfile : null;
  const firstName = seeker?.name?.trim().split(/\s+/)[0] || "";
  const displayName = firstName || (de ? "Ein Mitglied" : "A member");
  const title = firstName
    ? de ? `${firstName} sucht ein Zuhause in ${request.city}.` : `${firstName} is looking for a home in ${request.city}.`
    : undefined;
  const profileHref = seeker && `/members/${encodeURIComponent(seeker.id)}${de ? "?lang=de" : ""}`;
  const meet = firstName ? (de ? `${firstName} kennenlernen ›` : `Meet ${firstName} ›`) : (de ? "Profil ansehen ›" : "View profile ›");
  const about = firstName ? (de ? `Ein bisschen über ${firstName}.` : `A little about ${firstName}.`) : (de ? "Ein bisschen über dieses Mitglied." : "A little about this member.");
  const biography = seeker?.bio?.trim() && seeker.bio.trim() !== request.note?.trim() ? seeker.bio : null;
  const answers = answeredProfilePrompts(seeker?.profileAnswers);
  const experienceCount = sharedProfile && seeker && viewer.memberStatus === "member"
    ? await completedExperienceCount(seeker.id) : 0;
  const contactLabel = de ? "Kontakt aufnehmen" : "Get in touch";
  const contactProps = {
    listingId: request.id,
    kind: "search" as const,
    contactName: seeker?.name,
    actionLabel: contactLabel,
    available: sharedProfile?.availableOnTelegram ?? true,
    signedIn: Boolean(viewer),
    member: isMember(viewer),
    onboardingAccepted: hasAcceptedOnboarding(viewer),
    idCheckStatus: viewer.idCheckStatus,
    locale,
  };
  const status = effectiveStatus(request);
  const periods = requestPeriods(request);
  const nights = !request.flexibleDuration && periods.length === 1 ? periods[0].endDay - periods[0].startDay : null;
  const budgetNeedsReview = !request.flexibleDuration && request.budgetPeriod === "total" && (
    periods.length !== 1 || totalBudgetForStay(request, {
      checkIn: periods[0].startDay, checkOut: periods[0].endDay,
    }) === undefined);
  const results = isOwner && viewer.idCheckStatus === "verified" && status === "open" && request.checkOut !== null && !budgetNeedsReview
    ? await Promise.all(periods.filter(period => period.endDay > todayInBerlin()).map(({ startDay, endDay }) =>
      runSearch({ ...requestToSearch({ ...request, checkIn: startDay, checkOut: endDay }), excludeHostId: request.seekerId, includeGallery: true })))
    : [];


  const swap = showMemberDetails && request.swapListingId !== null
    && await isOwnPublishedListing(request.swapListingId, request.seekerId);

  const copy = listingDetailCopy[locale];
  const headline = (showMemberDetails && request.title) || title || copy.lookingIn(request.city);
  const [budgetAmount, budgetUnit] = request.maxBudgetCents !== null && request.budgetPeriod !== null
    ? listingDetailRate(request.maxBudgetCents, request.budgetPeriod, request.currency, locale).split(/ \/ | (?=total$|insgesamt$)/) : [];
  const budget = budgetAmount ? { amount: budgetAmount, unit: request.budgetPeriod === "total" ? budgetUnit : `${de ? "pro" : "per"} ${budgetUnit}` } : null;
  const [openFrom, ...openNotes] = request.checkOut === null ? formatRequestedPeriods(request, locale).split(" · ") : [];
  const dates = request.checkOut === null ? [openFrom]
    : request.flexibleDuration ? [listingDateRange(request.checkIn, request.checkOut, locale)]
    : periods.map(({ startDay, endDay }) => listingDateRange(startDay, endDay, locale));
  const dateNotes = [
    openNotes.length > 0 && openNotes.join(" · "),
    request.flexibleDuration ? copy.stayOf(formatFlexibleDuration(request.flexibleDuration, locale)) : nights !== null && copy.nights(nights),
    showMemberDetails && request.datesFlexible && !request.flexibleDuration && (request.checkOut === null
      ? (de ? "Flexibler Einzug" : "Flexible move-in") : copy.flexibleDates),
  ].filter(note => typeof note === "string");
  const preferredPlaces = showMemberDetails
    ? [...new Set([request.city, ...request.areas])].join(" · ")
    : request.city;
  const facts: OverviewFact[] = [
    { icon: "pin", label: copy.preferredLocation, text: preferredPlaces },
    { icon: "people", label: de ? "Anzahl der Personen" : "Number of people", text: copy.people(request.guests) },
    { icon: "pixel-house", label: copy.homeType, text: copy.roomTypes[request.roomType] },
  ];
  if (showMemberDetails) {
    if (request.withPets) facts.push({ icon: "paw", text: copy.withPets });
    if (request.needsAnmeldung) facts.push({ icon: "document", text: copy.needsRegistration });
    if (request.flintaOnly) facts.push({ icon: "text-only", text: "FLINTA*" });
  }
  const saved = isOwner ? undefined : (await savedKeys(viewer.id).catch(() => null))?.saved;
  const save = saved && <SavedPosts saved={saved}><SaveButton post={savedPostKey("search", id)} /></SavedPosts>;

  return (
    <div className={styles.canvas} lang={locale}>
    <div className={styles.page} data-search>
      <NavTab tab={isOwner ? "my-posts" : "explore"} />
      <div className="mb-2 flex items-center justify-between gap-3">
        <BackLink exploreReturn exploreLabel={isOwner ? (de ? "Zurück zu Explore" : "Back to Explore") : undefined}
          href={isOwner ? withMyPostsOrigin(de ? "/my-posts?lang=de" : "/my-posts", from) : `/explore?tab=people${de ? "&lang=de" : ""}`}>
          {isOwner ? (de ? "Zurück zu meinen Beiträgen" : "Back to My Posts") : de ? "Zurück zu Explore" : "Back to Explore"}
        </BackLink>
      </div>
      {status === "hidden" && <HiddenPostNotice locale={locale} />}
      {isOwner && status === "open" && <MembershipEndedNotice userId={viewer.id} kind="search" id={id} locale={locale} />}
      {isOwner && justPosted && status === "open" && (
        <Moment postKind="search" title="Your search is up." className="mb-6 max-w-md">
          Your search is on Explore under Home Seekers. Other members can see it and get in touch on Telegram. See homes that fit your search below.
        </Moment>
      )}
      <div className={styles.layout} data-has-person={Boolean((seeker && profileHref) || (!isOwner && status === "open"))}>
        <header className={`${styles.heading} flex min-w-0 items-start justify-between gap-3`}>
          <BesideTitle className={`${styles.headline} min-w-0`} data-long-title={headline.length > 105 ? "extra" : headline.length > 70 ? "long" : undefined} button={save}>
            <h1>{keepTogether(headline)}</h1>
          </BesideTitle>
          <div className="flex shrink-0 flex-col items-end">
            {isOwner && <RequestStatusBadge status={status} de={de} />}
            {shareable && <SharePost path={sharedPostPath("search", id)} title={`Looking for a home in ${request.city}`} detail={request.city} />}
          </div>
        </header>

        {((seeker && profileHref) || (!isOwner && status === "open")) && (
          <aside className={`${styles.person} ${styles.member}`} aria-label={seeker ? displayName : contactLabel}>
            {seeker && profileHref && <Link href={profileHref} data-artwork-link className={`${styles.seekerIdentity} ${styles.seekerPicture}`}>
              <ProfileSticker name={seeker.name?.trim() || displayName} image={seeker.image} preferences={seeker.profileSticker} className={styles.seekerPortrait} />
              <span data-interaction-label className="mt-2 inline-flex min-h-10 items-center font-retro text-xl [overflow-wrap:anywhere]">{meet}</span>
            </Link>}
            {!isOwner && status === "open" && (
              <div id="home-search-contact" className={styles.contact}>
                <ContactReveal {...contactProps} fullWidth welcomeStyle />
              </div>
            )}
          </aside>
        )}
        <div className={`${styles.copy} min-w-0`}>
          <section aria-labelledby="home-search-overview" className={`${styles.terms} ${styles.termsGroups} min-w-0`}>
            <h2 id="home-search-overview" className="sr-only">{copy.overview}</h2>
            {budget && <TermsGroup icon="money">
              <p className="flex flex-wrap items-baseline gap-x-1.5 text-sm text-ink-soft">
                <span className="sr-only">{copy.budget}</span>
                <span>{copy.upTo}</span>
                <strong className={`monetary-amount ${styles.termsMain}`}>{budget.amount}</strong>
                <span>{budget.unit}</span>
              </p>
            </TermsGroup>}
            <TermsGroup icon="dates">
              <p className="sr-only" id="home-search-dates">{copy.requestedDates}</p>
              <ul aria-labelledby="home-search-dates">
                {dates.map(range => <li key={range} className={styles.termsMain}>{range}</li>)}
              </ul>
              {dateNotes.map(note => <p key={note} className={styles.termsNote}>{note}</p>)}
            </TermsGroup>
            <div>
              <ListingFacts facts={facts} />
              {showMemberDetails && request.preferredAmenities?.length > 0 && (
                <p className="mt-3 text-sm text-ink-muted">{de ? "Gewünschte Ausstattung" : "Amenities wanted"}: {request.preferredAmenities.map(key => amenityLabels[key]).join(" · ")}</p>
              )}
            </div>

          {match && (
            <section className={styles.match} aria-labelledby="home-search-match">
              <h3 id="home-search-match" className="v6-h3 text-petrol">{de ? "Dein Zuhause und diese Suche" : "Your home and this search"}</h3>
              <p className="mt-2 text-sm text-ink-muted">
                {de ? "Verglichen mit deinem Zuhause " : "Compared with your home "}
                <Link className="v6-link" href={`/listing/${match.home.id}${de ? "?lang=de" : ""}`}>{match.home.title}</Link>.
              </p>
              <div className="mt-2"><FitMeter percent={match.fit.percent} unknown={match.fit.unknown} against="home" locale={locale} /></div>
              <FitReasons reasons={match.fit.reasons} plain locale={locale} />
              {match.fit.homeIncomplete && <p><PostEditLink href={postEditorHref(`/listing/${match.home.id}`, null, "detail", de)} className="v6-link action-text inline-flex min-h-11 items-center text-sm">{de ? "Beitrag bearbeiten" : "Edit your post"}</PostEditLink></p>}
              {request.datesFlexible && match.fit.percent < 100 && <p className="mt-1 text-sm text-ink-muted">{de ? "Der Einzugstermin ist flexibel. Vielleicht findet ihr gemeinsam passende Termine." : "Their move-in date is flexible, so you may find dates that work for you both."}</p>}
            </section>
          )}
          </section>

          {isOwner && status !== "hidden" && (
            <div className="mt-4">
              <RequestActions share={ownSharing !== undefined && <ShareOwnPost kind="search" id={id} title={`Looking for a home in ${request.city}`} detail={request.city} isPublic={ownSharing} />} from={typeof from === "string" ? from : null} id={request.id} status={status} openEnded={request.checkOut === null} flexible={Boolean(request.flexibleDuration)} coveredPeriods={request.coveredPeriods?.filter(period => period.endDay > todayInBerlin())} datesPassed={request.checkOut !== null && request.checkOut <= todayInBerlin()} />
            </div>
          )}

          {showMemberDetails && request.note && <ListingStory kind="search" locale={locale}>{request.note}</ListingStory>}

          {seeker && (biography || answers.length > 0 || experienceCount > 0) && (
            <section className="mt-7 max-w-prose [overflow-wrap:anywhere]" aria-labelledby="home-search-about">
              <h2 id="home-search-about" className="v6-h2">{about}</h2>
              {biography && <p className="mt-2 whitespace-pre-wrap leading-relaxed text-ink-soft">{biography}</p>}
              <ProfileQuestions answers={answers} locale={locale} />
              {experienceCount > 0 && profileHref && (
                <Link href={`${profileHref}#home-sharing-experiences`} className="v6-link action-text mt-2 inline-flex min-h-11 items-center text-sm">
                  {de ? `${experienceCount} Wohnerfahrungen` : `${experienceCount} shared ${experienceCount === 1 ? "stay" : "stays"}`}
                </Link>
              )}
            </section>
          )}


          {swap && <p className="mt-4 text-sm font-medium text-petrol"><HomeSwapIndicator locale={locale} /></p>}
        </div>

        {!isOwner && <div className={styles.report}><ReportButton listingId={request.id} kind="search" locale={locale} /></div>}
      </div>

      {isOwner && status === "open" && (budgetNeedsReview || results.length > 0) && (
        <h2 className="v3-title mt-10 flex items-center gap-2.5 border-t border-line-strong pt-8 text-[1.75rem]">
          <Image src="/icons/navigation/explore.png" alt="" width={32} height={32} unoptimized className="shrink-0 [image-rendering:pixelated]" />
          {de ? "Wohnungen für deine Suche." : "Homes for your search."}
        </h2>
      )}
      {isOwner && status === "open" && budgetNeedsReview && <p className="mt-2 text-sm text-ink-muted">
        {locale === "de" ? "Das Gesamtbudget gilt für den ursprünglichen Zeitraum. Prüfe dein Budget für die verbleibenden Tage." :
          "Your total budget was set for the original dates. Review it for the remaining dates to see matches."}
      </p>}
      {isOwner && status === "open" && request.checkOut === null && <div className="mt-10 border-t border-line-strong pt-2"><OpenEndedMatches request={request} locale={locale} /></div>}
      {results.map(result => (
        <section key={result.checkIn}>
          {results.length > 1 && <h3 className="v6-h2 mt-8">{listingDateRange(result.checkIn, result.checkOut, locale)}</h3>}
          <Matches results={result} locale={locale} viewer={viewer} />
        </section>
      ))}
    </div>
    </div>
  );
}

async function Matches({ results, locale, viewer }: {
  results: Awaited<ReturnType<typeof runSearch>>; locale: "en" | "de"; viewer: User | null;
}) {
  const unknown = results.budgetUnknown ?? [];
  const unconfirmed = results.unconfirmed ?? [];
  const hosts = await hostsForListings([...results.exact, ...results.nearMisses, ...unknown, ...unconfirmed].map(({ id }) => id)).catch(() => new Map());
  const contactRow = (id: number) => (
    <PreviewContactRow kind="offer" listingId={id} member={hosts.get(id)} locale={locale} viewer={viewer} />
  );
  const { exact, nearMisses, checkIn, checkOut } = results;
  const de = locale === "de";
  return (
    <>
      <section className="mt-2">
        <p className="text-sm text-ink-muted">
          {exact.length === 0
            ? (de ? "Noch kein Zuhause passt genau." : "No home fits exactly yet.")
            : de ? `${exact.length} Zuhause ${exact.length === 1 ? "passt" : "passen"} genau.` : `${exact.length} ${exact.length === 1 ? "home fits" : "homes fit"} exactly.`}
        </p>
        <div className="mt-3 space-y-3">
          {exact.map((l) => (
            <ListingCard key={l.id} listing={l} locale={locale} footer={contactRow(l.id)} checkIn={l.matchingStay?.checkIn ?? checkIn} checkOut={l.matchingStay?.checkOut ?? checkOut} />
          ))}
        </div>
      </section>

      {unconfirmed.length > 0 && (
        <section className="mt-10">
          <h3 className="v6-h3">{de ? "Noch zu klären" : "Needs confirmation"}</h3>
          <div className="mt-3 space-y-3">
            {unconfirmed.map(l => <ListingCard key={l.id} listing={l} locale={locale} footer={<>
              <p className="text-sm text-ink-muted">{[...matchConfirmationReasons(l.flexibleNights, l.maxGuests === null, locale), neighbourhoodFitReason(l.neighbourhoodFit, locale)].filter(Boolean).join(" ")}</p>
              {contactRow(l.id)}
            </>} checkIn={l.matchingStay?.checkIn ?? checkIn} checkOut={l.matchingStay?.checkOut ?? checkOut} fitUnknown />)}
          </div>
        </section>
      )}

      {unknown.length > 0 && (
        <section className="mt-10">
          <h3 className="v6-h3">{de ? "Budgetvergleich offen" : "Budget comparison unavailable"}</h3>
          <div className="mt-3 space-y-3">
            {unknown.map(l => <ListingCard key={l.id} listing={l} locale={locale} footer={contactRow(l.id)}
              checkIn={l.matchingStay?.checkIn ?? checkIn} checkOut={l.matchingStay?.checkOut ?? checkOut} fitUnknown />)}
          </div>
        </section>
      )}

      {nearMisses.length > 0 && (
        <section className="mt-10">
          <h3 className="v6-h3">{de ? "Passt fast." : "Not quite, but close."}</h3>
          <p className="mt-1.5 text-sm text-ink-muted max-w-prose">
            {de ? "Diese Angebote passen nicht ganz zu deiner Suche. Frag nach, ob die Mitglieder flexibel sind." : "These don’t fit your search exactly. Members are often flexible, so it’s worth saying hello."}
          </p>
          <div className="mt-3 space-y-3">
            {nearMisses.map((l) => (
              <NearMissCard key={l.id} listing={l} locale={locale} footer={contactRow(l.id)} checkIn={l.matchingStay?.checkIn ?? checkIn} checkOut={l.matchingStay?.checkOut ?? checkOut} />
            ))}
          </div>
        </section>
      )}

      <p className="mt-10 text-sm text-ink-faint">
        {de ? "Andere Daten ausprobieren?" : "Want to try other dates?"} <Link href={de ? "/?lang=de" : "/"} className="underline underline-offset-2">{de ? "Suchen" : "Search"}</Link>
      </p>
    </>
  );
}
