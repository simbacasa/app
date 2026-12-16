import { HiddenPostNotice } from "@/components/hidden-post-notice";
import { ReportButton } from "@/components/report-button";
import { completedExperienceCount } from "@/lib/home-sharing-experiences";
import { experiencesEnabled } from "@/lib/pilot-flags";
import { amenityLabels } from "@/lib/property-details";
import { requireVerifiedMarketplace } from "@/lib/access";
import { withMyPostsOrigin } from "@/lib/my-posts-navigation";
import { totalBudgetForStay } from "@/lib/pricing";
import { requestPeriods } from "@/lib/request-periods";
import { totalNights } from "@/lib/blocks";
import { PreviewContactRow } from "@/components/member-contact-row";
import type { User } from "@/db/schema";
import { ListingOverview, ListingStory, type OverviewFact } from "@/components/listing-overview";
import { listingDateRange, listingDetailCopy, listingDetailRate } from "@/lib/listing-detail-copy";
import { MemberContactRow } from "@/components/member-contact-row";
import { NavTab } from "@/components/v6/nav-tab";
import { canSeeNames } from "@/lib/access";
import { BackLink } from "@/components/v6/back-link";
import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { Moment } from "@/components/v6/moment";
import { ListingContactSection } from "@/components/listing-contact-section";
import { contactAvailableSql } from "@/lib/contact";
import { ContactReveal } from "@/components/contact-reveal";
import { hasAcceptedOnboarding } from "@/lib/onboarding-progress";
import { getDb } from "@/db";
import { users } from "@/db/schema";
import { eq } from "drizzle-orm";
import { currentUser, isMember } from "@/lib/session";
import { getRequest, getActiveMemberSearch, getActiveSearchForDetail, effectiveStatus, requestToSearch } from "@/lib/requests";
import { isOwnPublishedListing } from "@/lib/swap";
import { hostsForListings, runSearch } from "@/lib/search";
import { todayInBerlin } from "@/lib/dates";
import { ListingCard, NearMissCard } from "@/components/listing-card";
import { RequestActions } from "@/components/request-actions";
import { RequestStatusBadge } from "@/components/request-status-badge";
import { PostKind } from "@/components/post-kind";
import { DetailFitNote } from "@/components/detail-fit-note";
import { bestPersonFit, personDetailFit, type DetailFit } from "@/lib/detail-fit";
import { criteriaForListing } from "@/lib/people-search";
import { getListingsByHost } from "@/lib/listings";
import { peopleCriteria } from "@/components/explore/people-results";

export const dynamic = "force-dynamic";
export const metadata = { title: "Your request · SimbaCasa" };

export default async function RequestPage({ params, searchParams }: {
  params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const id = Number((await params).id);
  const sp = await searchParams;
  const from = sp.from;
  const locale: "en" | "de" = sp.lang === "de" ? "de" : "en";
  const justPosted = sp.posted === "1";
  const fromPeople = typeof sp.fromPeople === "string" && sp.fromPeople.startsWith("/search/people?") ? sp.fromPeople : null;
  const viewer = await currentUser();
  if (!Number.isInteger(id) || viewer?.isBanned) notFound();
  if (!viewer) redirect(`/sign-in?${new URLSearchParams({ next: withMyPostsOrigin(`/requests/${id}`, from) })}`);
  requireVerifiedMarketplace(viewer, withMyPostsOrigin(`/requests/${id}`, from), locale === "de");
  const existing = await getRequest(id);
  const isOwner = existing !== null && existing.seekerId === viewer?.id;
  const showMemberDetails = Boolean(viewer);
  const request = isOwner ? existing : await getActiveSearchForDetail(id);
  if (!request) notFound();

  // How well they fit the filters you came from, or else one of your homes that's up.
  let fit: { fit: DetailFit; against: string } | null = null;
  if (!isOwner && await getActiveMemberSearch(id)) {
    if (fromPeople) {
      const f = personDetailFit(request, peopleCriteria(Object.fromEntries(new URLSearchParams(fromPeople.slice("/search/people?".length)))));
      if (f) fit = { fit: f, against: "with your filters" };
    } else if (viewer.idCheckStatus === "verified") {
      const homes = (await getListingsByHost(viewer.id).catch(() => []))
        .filter((l) => l.status === "published" && !l.expired && l.blocks.length > 0);
      const best = bestPersonFit(request, homes, criteriaForListing);
      if (best) fit = { fit: best.fit, against: best.label };
    }
  }

  const [seeker] = isOwner ? [viewer] : !canSeeNames(viewer) ? [] : await getDb()
    .select({ name: users.name, image: users.image, idCheckStatus: users.idCheckStatus, availableOnTelegram: contactAvailableSql() }).from(users)
    .where(eq(users.id, request.seekerId)).limit(1);
  const seekerIdentity = seeker ? { id: request.seekerId, name: seeker.name, image: seeker.image, idChecked: seeker.idCheckStatus === "verified" } : null;
  const experienceCount = seekerIdentity && !isOwner && viewer.memberStatus === "member" && experiencesEnabled()
    ? await completedExperienceCount(seekerIdentity.id) : 0;
  const contactProps = {
    listingId: request.id,
    kind: "search" as const,
    contactName: seeker?.name,
    supportingText: "A shared home starts with a hello.",
    available: seeker && "availableOnTelegram" in seeker ? seeker.availableOnTelegram : true,
    signedIn: Boolean(viewer),
    member: viewer ? isMember(viewer) : false,
    onboardingAccepted: viewer ? hasAcceptedOnboarding(viewer) : false,
    idCheckStatus: viewer?.idCheckStatus ?? "none",
    locale,
  };
  const status = effectiveStatus(request);
  const periods = requestPeriods(request);
  const nights = totalNights(periods);
  const budgetNeedsReview = request.budgetPeriod === "total" && (
    periods.length !== 1 || totalBudgetForStay(request, {
      checkIn: periods[0].startDay, checkOut: periods[0].endDay,
    }) === undefined);
  const results = isOwner && viewer.idCheckStatus === "verified" && status === "open" && !budgetNeedsReview
    ? await Promise.all(periods.filter(period => period.endDay > todayInBerlin()).map(({ startDay, endDay }) =>
      runSearch({ ...requestToSearch({ ...request, checkIn: startDay, checkOut: endDay }), includeGallery: true })))
    : [];


  const swap = showMemberDetails && request.swapListingId !== null
    && await isOwnPublishedListing(request.swapListingId, request.seekerId);

  const copy = listingDetailCopy[locale];
  const budget = request.maxBudgetCents !== null && request.budgetPeriod !== null
    ? listingDetailRate(request.maxBudgetCents, request.budgetPeriod, request.currency, locale)
    : null;
  const dates = periods.map(({ startDay, endDay }) => listingDateRange(startDay, endDay, locale)).join(" · ");
  const preferredPlaces = showMemberDetails
    ? [...new Set([request.city, ...request.areas])].join(" · ")
    : request.city;
  const facts: OverviewFact[] = [
    { icon: "pin", label: copy.preferredLocation, text: preferredPlaces },
    { icon: "calendar", label: copy.requestedDates, text: `${dates} · ${copy.nights(nights)}` },
    { icon: "pixel-house", label: copy.homeType, text: copy.roomTypes[request.roomType] },
    { icon: "people", text: copy.people(request.guests) },
  ];
  if (showMemberDetails) {
    if (request.datesFlexible) facts.push({ icon: "calendar", text: copy.flexibleDates });
    if (request.withPets) facts.push({ icon: "heart", text: copy.withPets });
    if (request.needsAnmeldung) facts.push({ icon: "pin", text: copy.needsRegistration });
    if (request.flintaOnly) facts.push({ icon: "verified", text: copy.flinta });
  }

  return (
    <div className={`mx-auto max-w-3xl px-5 py-5 sm:py-8 ${isOwner ? "" : "lg:max-w-6xl lg:px-6 lg:pt-10"}`}>
      <NavTab tab={isOwner ? "my-posts" : "explore"} />
      <div className="mb-2">
        <BackLink exploreReturn href={isOwner ? withMyPostsOrigin("/my-listings", from) : "/explore?tab=people"}>
          {isOwner ? "Back to My Posts" : "Back to People"}
        </BackLink>
      </div>
      {status === "hidden" && <HiddenPostNotice locale={locale} />}
      {isOwner && justPosted && status === "open" && (
        <Moment title="Your search is up." className="mb-6 max-w-md">
          Your search is on Explore → People. Approved members can see it and members with verified identities can get in touch. See homes that fit your search below.
        </Moment>
      )}
      <div className={isOwner ? "" : "grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-12"}>
        <div className="min-w-0">
          <header className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <PostKind kind="search" />
              <h1 className="v6-h1 mt-1 [overflow-wrap:anywhere]">{copy.lookingIn(request.city)}</h1>
              {budget && <p className="mt-1 text-sm font-medium text-petrol">{copy.upTo} {budget}</p>}
            </div>
            <RequestStatusBadge status={status} de={locale === "de"} />
          </header>
          {isOwner && <div className="mt-3"><MemberContactRow kind="search" locale={locale} member={seekerIdentity} /></div>}

          <ListingOverview kind="search" facts={facts} locale={locale}>
            {fit && <DetailFitNote fit={fit.fit} against={fit.against} />}
          </ListingOverview>

          {showMemberDetails && request.preferredAmenities?.length > 0 && (
            <p className="mt-3 text-sm text-ink-muted">{locale === "de" ? "Gewünschte Ausstattung" : "Amenities wanted"} · {request.preferredAmenities.map(key => amenityLabels[key]).join(" · ")}</p>
          )}
          {showMemberDetails && request.note && (
            <ListingStory kind="search" locale={locale}>{request.note}</ListingStory>
          )}

          {swap && (
            <p className="mt-4 text-sm font-medium text-petrol">Swap possible · {dates}</p>
          )}
          {isOwner && status !== "hidden" && (
            <div className="mt-4 border-t border-line pt-4">
              <RequestActions from={typeof from === "string" ? from : null} id={request.id} status={status} coveredPeriods={request.coveredPeriods?.filter(period => period.endDay > todayInBerlin())} datesPassed={request.checkOut <= todayInBerlin()} />
            </div>
          )}
        </div>
        {!isOwner && (
          <ListingContactSection kind="search" member={seekerIdentity} locale={locale} experienceCount={experienceCount}
            contact={status === "open" ? <ContactReveal {...contactProps} fullWidth /> : undefined}>
            <ReportButton listingId={request.id} kind="search" locale={locale} />
          </ListingContactSection>
        )}
      </div>

      {isOwner && status === "open" && budgetNeedsReview && <p className="mt-6 text-sm text-ink-muted">
        {locale === "de" ? "Das Gesamtbudget gilt für den ursprünglichen Zeitraum. Prüfe dein Budget für die verbleibenden Tage." :
          "Your total budget was set for the original dates. Review it for the remaining dates to see matches."}
      </p>}
      {results.map(result => (
        <section key={result.checkIn}>
          {results.length > 1 && <h2 className="v6-h2 mt-8">{listingDateRange(result.checkIn, result.checkOut, locale)}</h2>}
          <Matches results={result} locale={locale} viewer={viewer} />
        </section>
      ))}
    </div>
  );
}

async function Matches({ results, locale, viewer }: {
  results: Awaited<ReturnType<typeof runSearch>>; locale: "en" | "de"; viewer: User | null;
}) {
  const hosts = await hostsForListings([...results.exact, ...results.nearMisses].map(({ id }) => id)).catch(() => new Map());
  const contactRow = (id: number) => (
    <PreviewContactRow kind="offer" listingId={id} member={hosts.get(id)} locale={locale} viewer={viewer} />
  );
  const { exact, nearMisses, checkIn, checkOut } = results;
  return (
    <>
      <section className="mt-8">
        <h2 className="text-sm font-medium text-ink-soft">
          {exact.length === 0
            ? "No place fits your request exactly yet"
            : `${exact.length} ${exact.length === 1 ? "place fits" : "places fit"} your request`}
        </h2>
        <div className="mt-3 space-y-3">
          {exact.map((l) => (
            <ListingCard key={l.id} listing={l} locale={locale} footer={contactRow(l.id)} checkIn={checkIn} checkOut={checkOut} />
          ))}
        </div>
      </section>

      {nearMisses.length > 0 && (
        <section className="mt-10">
          <h2 className="v3-title text-[1.75rem]">Not quite, but close.</h2>
          <p className="mt-1.5 text-sm text-ink-muted max-w-prose">
            These don&apos;t fit your request as posted. Hosts here are often
            flexible, so it&apos;s worth saying hello.
          </p>
          <div className="mt-3 space-y-3">
            {nearMisses.map((l) => (
              <NearMissCard key={l.id} listing={l} locale={locale} footer={contactRow(l.id)} checkIn={checkIn} checkOut={checkOut} />
            ))}
          </div>
        </section>
      )}

      <p className="mt-10 text-sm text-ink-faint">
        Want to try other dates? <Link href="/" className="underline underline-offset-2">Search</Link>
      </p>
    </>
  );
}
