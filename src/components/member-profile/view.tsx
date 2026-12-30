import { TelegramGroupInvite } from "@/components/telegram-group-invite";
import { TelegramUsernamePrompt } from "@/components/telegram-username-prompt";
import { normaliseTelegramUsername } from "@/lib/telegram-username";
import { loadPersonalMembership, losesPaidDays } from "@/lib/personal-membership";
import { invitationConnections, type InvitationConnectionPerson } from "@/lib/invitation-connections";
import { formatAdvertisedPrice } from "@/lib/accommodation-cost";
import { supportPreviewEnabled } from "@/lib/support-preview";
import { ReportButton } from "@/components/report-button";
import { cookies } from "next/headers";
import { legalLanguage, legalLanguageCookie } from "@/lib/legal-language";
import { noticeGlobeApplicationAction } from "@/lib/noticeglobe-application";
import { requireVerifiedMarketplace } from "@/lib/access";
import { publishedSearchHomeTypes } from "@/lib/home-type-copy";
import { formatOpenEnded } from "@/lib/open-ended-availability";
import { formatFlexibleDuration } from "@/lib/flexible-search";
import { requestPeriods } from "@/lib/request-periods";
import { ShareOwnPost } from "@/components/post-sharing";
import { PostEditLink } from "@/components/post-edit-link";
import { postEditorHref } from "@/lib/my-posts-navigation";
import type { SharedPostKind } from "@/lib/shared-posts";
import { coverPosition } from "@/lib/property-details";
import { MemberListingRow } from "@/components/member-listing-row";
import { todayInBerlin } from "@/lib/dates";
import { formatRate, readFixedStayPrice } from "@/lib/pricing";
import { areaOf } from "@/lib/visibility";
import { requestFields } from "@/lib/requests";
import { liveOfferFilter, liveSearchFilter } from "@/lib/post-discovery";
import { HistoryBack } from "@/components/v6/history-back";
import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { and, desc, eq, gt, inArray } from "drizzle-orm";
import { ContactReveal } from "@/components/contact-reveal";
import { hasAcceptedOnboarding } from "@/lib/onboarding-progress";
import { currentUser, isMember } from "@/lib/session";
import { getPublicProfile } from "@/lib/members";
import { getDb } from "@/db";
import { availabilityBlocks, housingRequests, listingPhotos, listings, users } from "@/db/schema";
import { ProfileSticker } from "@/components/profile-sticker";
import { ExperienceBreakdown, experienceCounts } from "@/components/experience-breakdown";
import { ExperienceStories } from "@/components/experience-stories";
import { FinishedStays, splitStays } from "@/components/my-post-experiences";
import { NextStep, NextSteps, nextStepTile } from "@/components/next-step-tile";
import { RecordOwnStay } from "@/components/record-own-stay";
import { completedExperienceCount, listMemberArrangements, publishedExperiences } from "@/lib/home-sharing-experiences";
import { PROFILE_QUESTIONS_HEADING, answeredProfilePrompts } from "@/lib/profile-prompts";
import { ProfileQuestions } from "@/components/profile-questions";
import { socialLabel } from "@/lib/social-link";

import type { ReactNode } from "react";
import type { User } from "@/db/schema";
import { onboardingReady } from "@/lib/onboarding-progress";
import { onboardingReturnPath } from "@/lib/onboarding-return";
import { pendingAccountEmail } from "@/lib/account-email";
import { EditProfileTrigger, ProfileAccountActions } from "./controls";
import { accountDraftKinds } from "@/lib/account-drafts";
import styles from "./view.module.css";

export async function MemberProfile({ id, lang, owner, next, editProfile }: {
  id: string; lang?: string; owner?: User; next?: string | null; editProfile?: boolean;
}) {
  const locale = lang === "de" ? "de" : "en";
  const de = locale === "de";
  const viewer = owner ?? await currentUser();
  if (!viewer) redirect(`/sign-in?next=/members/${id}`);

  if (viewer.isBanned && !owner) notFound();
  const isSelf = viewer.id === id;
  if (!isSelf) requireVerifiedMarketplace(viewer, `/members/${encodeURIComponent(id)}`, de);

  if (isSelf && !owner) redirect(`/profile${de ? "?lang=de" : ""}`);
  const person = await getPublicProfile(id, viewer);
  if (!person || (person.isBanned && !isSelf) || (person.memberStatus !== "member" && !isSelf)) {
    notFound();
  }

  const connections = await invitationConnections(viewer, id);
  const firstName = person.name?.trim().split(/\s+/)[0] || (de ? "Ein Mitglied" : "A member");
  const sharedAnswers = answeredProfilePrompts(person.profileAnswers);
  const bio = person.bio?.trim();
  const reviewName = isSelf ? "you" : person.name?.trim().split(/\s+/)[0] || "this member";
  const publicSocialLabel = socialLabel(person.socialUrl);
  const db = getDb();
  const today = todayInBerlin();
  const showExperiences = viewer.memberStatus === "member" && !viewer.isBanned
    && person.memberStatus === "member" && !person.isBanned;
  const [reviews, experienceCount, places, searches, billingInformation, pendingEmail, draftKinds, arrangements] = await Promise.all([
    showExperiences ? publishedExperiences(id) : [],
    showExperiences ? completedExperienceCount(id) : 0,
    db.select({
      id: listings.id, isPublic: listings.allowPublicSharing, title: listings.title, address: listings.address, neighbourhood: listings.neighbourhood, city: listings.city, country: listings.country,
      propertyDetails: listings.propertyDetails, currency: listings.currency, openEndedStartDay: listings.openEndedStartDay, minNights: listings.minNights, fixedStayCents: listings.fixedStayCents,
      fixedStayStartDay: listings.fixedStayStartDay, fixedStayEndDay: listings.fixedStayEndDay, priceNightCents: listings.priceNightCents,
      priceWeekCents: listings.priceWeekCents, priceMonthCents: listings.priceMonthCents,
      mandatoryCosts: listings.mandatoryCosts, utilityStatus: listings.utilityStatus, utilitiesIncluded: listings.utilitiesIncluded,
      recurringMandatoryCost: listings.recurringMandatoryCost, oneTimeMandatoryCostCents: listings.oneTimeMandatoryCostCents,
    }).from(listings).innerJoin(users, eq(listings.hostId, users.id))
      .where(and(eq(listings.hostId, id), liveOfferFilter(today)))
      .orderBy(desc(listings.createdAt), desc(listings.id)),
    db.select({ request: requestFields, isPublic: housingRequests.allowPublicSharing }).from(housingRequests).innerJoin(users, eq(housingRequests.seekerId, users.id))
      .where(and(eq(housingRequests.seekerId, id), liveSearchFilter(today)))
      .orderBy(desc(housingRequests.createdAt), desc(housingRequests.id)),
    owner && !owner.isBanned ? loadPersonalMembership(id) : null,
    owner && !owner.isBanned ? pendingAccountEmail(id).catch(() => undefined) : undefined,
    owner && !owner.isBanned ? accountDraftKinds(id) : [],
    owner && showExperiences ? listMemberArrangements(id, onboardingReady(owner)) : [],
  ]);
  const { finished: finishedStays } = splitStays(arrangements, today);
  const ids = places.map((place) => place.id);
  const [photos, periods] = ids.length ? await Promise.all([
    db.select({ listingId: listingPhotos.listingId, key: listingPhotos.r2Key }).from(listingPhotos)
      .where(and(inArray(listingPhotos.listingId, ids), eq(listingPhotos.sortOrder, 0)))
      .orderBy(listingPhotos.id),
    db.select().from(availabilityBlocks)
      .where(and(inArray(availabilityBlocks.listingId, ids), gt(availabilityBlocks.endDay, today)))
      .orderBy(availabilityBlocks.startDay),
  ]) : [[], []];
  const localeQuery = de ? "?lang=de" : "";
  const searchTitles = publishedSearchHomeTypes[locale];
  const application = owner && !onboardingReady(owner) ? noticeGlobeApplicationAction(owner, locale) : null;

  const membershipLocale = owner ? legalLanguage((await cookies()).get(legalLanguageCookie)?.value ?? locale) : locale;
  const editableProfile = owner && !owner.isBanned ? {
    name: owner.name, bio: owner.bio, socialUrl: owner.socialUrl, profileAnswers: owner.profileAnswers, image: owner.image, profileSticker: owner.profileSticker,
  } : null;
  const returnTo = owner && onboardingReturnPath(owner.onboardingReturnPath);
  const displayName = isSelf ? person.name?.trim() || firstName : firstName;
  const headings = de ? {
    offers: isSelf ? "Wohnraum, den ich teile." : `Wohnraum, den ${firstName} teilt.`,
    searches: isSelf ? "Wohnraum, den ich suche." : `Wohnraum, den ${firstName} sucht.`,
  } : {
    offers: isSelf ? "Homes I’m sharing." : `Homes ${firstName} is sharing.`,
    searches: isSelf ? "Homes I’m looking for." : `Homes ${firstName} is looking for.`,
  };

  const ownActions = (kind: SharedPostKind, postId: number, title: string, city: string, isPublic: boolean) => isSelf && <>
    <PostEditLink href={postEditorHref(kind === "offer" ? `/listing/${postId}` : `/requests/${postId}`, null, "profile", de)}
      aria-label={`${de ? "Bearbeiten" : "Edit"}: ${title}`} className="btn btn-secondary">{de ? "Bearbeiten" : "Edit"}</PostEditLink>
    <ShareOwnPost kind={kind} id={postId} title={title} detail={city} isPublic={isPublic} />
  </>;

  const showSupport = Boolean(owner && !owner.isBanned && supportPreviewEnabled());

  return (
    <div className={`${styles.profile} mx-auto max-w-5xl px-4 pb-5 pt-4 sm:px-5 sm:pt-6`} lang={locale}>
      {owner ? <h1 className="v6-h1 mb-4 text-petrol">{de ? "Dein Profil." : "Your profile."}</h1> : <div className="mb-2"><HistoryBack fallback="/" /></div>}
      <section className={styles.panel} aria-labelledby="member-profile-name">
        <div className={styles.portrait}>
          {!person.image && editableProfile ? <EditProfileTrigger de={de} profile={editableProfile} photograph />
            : <ProfileSticker name={person.name?.trim() || displayName} image={person.image} preferences={person.profileSticker} />}
        </div>
        <div className={styles.details}>
          <div className={styles.identity}>
            {owner ? <h2 id="member-profile-name" className="v6-h2 text-petrol">{displayName}</h2>
              : <h1 id="member-profile-name" className="v6-h1 text-petrol">{de ? `Lerne ${firstName} kennen.` : `Meet ${firstName}.`}</h1>}
            {person.memberStatus === "member" && <p className="mt-1 text-sm text-ink-muted">
              {de ? "Mitglied seit" : "Member since"} {new Date(person.createdAt).toLocaleDateString(de ? "de-DE" : "en-GB", { month: "long", year: "numeric" })}
            </p>}
          </div>
          {(bio || publicSocialLabel) && (
            <div className={styles.introduction}>
              {bio && <p className="max-w-prose whitespace-pre-wrap leading-relaxed text-ink">{person.bio}</p>}
              {publicSocialLabel && (
                <p className="mt-2 text-sm"><a href={person.socialUrl!} target="_blank" rel="nofollow noopener noreferrer ugc" className="v6-link inline-flex max-w-full items-baseline gap-1.5 break-all"><span aria-hidden="true">↗</span>{publicSocialLabel}</a></p>
              )}
            </div>
          )}
          {(editableProfile || (!isSelf && person.memberStatus === "member" && !person.isBanned)) && (
            <div className={styles.profileActions}>
              {editableProfile ? <EditProfileTrigger de={de} profile={editableProfile} next={next} editProfile={editProfile} />
                : <ContactReveal welcomeStyle available={person.availableOnTelegram} kind="profile" memberId={id}
                  contactName={firstName} locale={locale} signedIn member={isMember(viewer)}
                  onboardingAccepted={hasAcceptedOnboarding(viewer)} idCheckStatus={viewer.idCheckStatus} />}
            </div>
          )}
        </div>
      </section>
      {owner && onboardingReady(owner) && !normaliseTelegramUsername(owner.telegramHandle) && <TelegramUsernamePrompt profile />}
      {owner && <TelegramGroupInvite user={owner} />}
      {(connections.invitedBy || connections.invited.length > 0) && (
        <section className={styles.connections} aria-labelledby="profile-connections">
          <h2 id="profile-connections" className="v6-h2">
            {isSelf ? (de ? "Menschen, mit denen ich verbunden bin." : "People I’m connected to.")
              : (de ? `Menschen, mit denen ${firstName} verbunden ist.` : `People ${firstName} is connected to.`)}
          </h2>
          <div className={styles.connectionGroups}>
            {connections.invitedBy && <ConnectionGroup id="profile-inviter" people={[connections.invitedBy]} localeQuery={localeQuery}
              heading={isSelf ? (de ? "Hat mich eingeladen" : "Invited me") : (de ? "Eingeladen von" : "Invited by")}
              fallback={de ? "Mitglied" : "Member"} />}
            {connections.invited.length > 0 && <ConnectionGroup id="profile-invitees" people={connections.invited} localeQuery={localeQuery}
              heading={isSelf ? (de ? "Von mir eingeladen" : "I invited") : (de ? `Von ${firstName} eingeladen` : `Invited by ${firstName}`)}
              fallback={de ? "Mitglied" : "Member"} />}
          </div>
        </section>
      )}
      {sharedAnswers.length > 0 && <ProfileQuestions answers={sharedAnswers} locale={locale} illustrated
        heading={locale === "de" ? `${firstName} kennenlernen.` : PROFILE_QUESTIONS_HEADING} />}

      {application && <section className="special-window mt-4 border border-petrol bg-paper p-4" aria-label={de ? "Deine Bewerbung" : "Your application"}>
        <p className="text-sm">{application.message}</p>
        <Link href={application.href} className="v6-link inline-flex min-h-11 items-center">{application.label}</Link>
      </section>}
      {owner && !application && !owner.isBanned && owner.memberStatus !== "rejected" && (!onboardingReady(owner) || returnTo) && (
        <Link href={onboardingReady(owner) && returnTo ? returnTo : "/join"} className="v6-link mt-3 inline-flex min-h-11 items-center">
          {onboardingReady(owner) ? (de ? "Dort weitermachen, wo du aufgehört hast" : "Pick up where you left off") : (de ? "Stand deiner Bewerbung" : "Application status")}
        </Link>
      )}

      {(places.length > 0 || searches.length > 0) && (
      <div className={`grid gap-5 ${places.length > 0 && searches.length > 0 ? "md:grid-cols-2" : ""}`}>
      {places.length > 0 && (
        <section className="mt-4 sm:mt-5">
          <h2 className="v6-h2">{headings.offers}</h2>
          <ProfilePostList items={places.map((place) => {
              const fixed = readFixedStayPrice(place);
              return (
                <MemberListingRow key={place.id} href={`/listing/${place.id}${localeQuery}`}
                  title={place.title} location={areaOf(place.address, place.city, place.neighbourhood)}
                  city={place.city} country={place.country}
                  cover={photos.find((photo) => photo.listingId === place.id)?.key ?? null}
                  position={coverPosition(place.propertyDetails?.coverFraming)}
                  periods={periods.filter((period) => period.listingId === place.id).map((period) => ({
                    startDay: Math.max(period.startDay, today), endDay: period.endDay,
                  }))}
                  preferences={place.openEndedStartDay != null ? formatOpenEnded(place.openEndedStartDay, place.minNights, locale) : undefined}
                  price={formatAdvertisedPrice({ ...place, fixedStayPrice: fixed }, place.currency, locale) || null} locale={locale}
                  actions={ownActions("offer", place.id, place.title, place.city, place.isPublic)} />
              );
            })} de={de} />
        </section>
      )}

      {searches.length > 0 && (
        <section className="mt-4 sm:mt-5">
          <h2 className="v6-h2">{headings.searches}</h2>
          <ProfilePostList items={searches.map(({ request, isPublic }) => (
              <MemberListingRow key={request.id} href={`/requests/${request.id}${localeQuery}`}
                title={searchTitles[request.roomType]}
                location={[...request.areas.filter((area) => area !== request.city), request.city].join(", ")}
                periods={requestPeriods(request).filter(period => period.endDay > today).map(period => ({ ...period, startDay: request.flexibleDuration ? period.startDay : Math.max(period.startDay, today) }))}
                preferences={[
                  `${request.guests} ${request.guests === 1 ? (de ? "Person" : "person") : (de ? "Personen" : "people")}`,
                  request.checkOut === null ? formatOpenEnded(request.checkIn, request.openEndedMinimumNights, locale) : request.flexibleDuration
                    ? `${de ? "Gewünschter Aufenthalt" : "Desired stay"}: ${formatFlexibleDuration(request.flexibleDuration, locale)}`
                    : request.datesFlexible && (de ? "Flexible Termine" : "Flexible dates"),
                  request.needsAnmeldung && (de ? "Anmeldung benötigt" : "Needs address registration"),
                ].filter(Boolean).join(" · ")}
                price={request.maxBudgetCents !== null && request.budgetPeriod
                  ? `${de ? "Bis zu" : "Up to"} ${formatRate(request.maxBudgetCents, request.budgetPeriod, request.currency)}` : null}
                locale={locale} actions={ownActions("search", request.id, `Looking for a home in ${request.city}`, request.city, isPublic)} />
            ))} de={de} />
        </section>
      )}

      </div>
      )}

      {showExperiences && <section id="home-sharing-experiences" className="mt-5 scroll-mt-6 sm:mt-7">
        <h2 className="v6-h2">Shared stays.</h2>
        {(experienceCount > 0 || reviews.length > 0) && <p className="mt-2 text-sm text-ink-muted">
          {experienceCount} completed {experienceCount === 1 ? "stay" : "stays"}
          {" · "}{reviews.length} published {reviews.length === 1 ? "review" : "reviews"}
        </p>}
        {experienceCount === 0 && reviews.length === 0 && <p className="mt-2 text-sm text-ink-muted">No shared stays yet.</p>}
        <ExperienceBreakdown counts={experienceCounts(reviews)} name={reviewName} as="both" />
        <ExperienceStories reviews={reviews} name={reviewName} ownProfile={isSelf} />
        {owner && <>
          <FinishedStays stays={finishedStays} today={today} />
          <NextSteps className="mt-4" tiles={[
            onboardingReady(owner) && <RecordOwnStay />,
            finishedStays.length > 0 && <Link href="/safe-home-sharing#safe-home-handover" className={nextStepTile}>
              <NextStep picture="handover" label="Handover guide" question="Moving in or out?" />
            </Link>,
          ]} />
        </>}
      </section>}
      {owner && <section className="mt-6 sm:mt-8">
        <h2 className="v6-h2">{de ? "Dein Konto" : "Your account"}</h2>
        <ProfileAccountActions
        supportHref={showSupport ? (de ? "/profile/support?lang=de" : "/profile/support") : undefined}
        telegramHandle={owner.telegramHandle}
        telegramLinked={Boolean(owner.telegramId)}
        isBanned={owner.isBanned}
        canInvite={onboardingReady(owner)}
        accountEmail={owner.accountEmail}
        pendingEmail={pendingEmail}
        draftKinds={draftKinds}
        paidMembership={billingInformation ? losesPaidDays(billingInformation) : false}
        suggestedEmail={billingInformation?.billing?.email || (owner.emailVerified && !owner.email.endsWith(".invalid") ? owner.email : undefined)}
        verificationStatus={owner.idCheckStatus}
        de={de}
        membershipHref={`/membership?lang=${membershipLocale}`}
        connectionVisibility={onboardingReady(owner) ? connections.visible : undefined}
        invitationHidden={owner.invitedById ? owner.invitationHistoryHidden : undefined}
        />
      </section>}
      {!isSelf && <ReportButton kind="member" memberId={id} />}
    </div>
  );
}

function ConnectionGroup({ id, heading, people, localeQuery, fallback }: {
  id: string; heading: string; people: InvitationConnectionPerson[]; localeQuery: string; fallback: string;
}) {
  return <section aria-labelledby={id}>
    <h3 id={id} className={styles.connectionHeading}>{heading}</h3>
    <ul className={styles.connectionStickers}>
      {people.map(person => {
        const name = person.name?.trim() || fallback;
        return <li key={person.id}>
          <Link href={`/members/${encodeURIComponent(person.id)}${localeQuery}`} aria-label={name}>
            <ProfileSticker name={name} image={person.image} preferences={person.profileSticker} />
          </Link>
        </li>;
      })}
    </ul>
  </section>;
}

function ProfilePostList({ items, de }: { items: ReactNode[]; de: boolean }) {
  return <>
    <ul className="-mx-2 mt-2 space-y-1">{items.slice(0, 3)}</ul>
    {items.length > 3 && <details className="mt-1">
      <summary className="v6-link w-fit cursor-pointer py-3 text-sm">{de ? "Alle anzeigen" : "See all posts"}</summary>
      <ul className="-mx-2 space-y-1">{items.slice(3)}</ul>
    </details>}
  </>;
}
