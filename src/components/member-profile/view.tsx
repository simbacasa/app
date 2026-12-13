import { requireMarketplaceAdmission } from "@/lib/access";
import { homeTypeCopy } from "@/lib/home-type-copy";
import { requestPeriods } from "@/lib/request-periods";
import { MemberListingRow } from "@/components/member-listing-row";
import { todayInBerlin } from "@/lib/dates";
import { formatFixedStayPrice, formatRate, readFixedStayPrice } from "@/lib/pricing";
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
import { AvatarZoom } from "@/components/avatar-zoom";
import { ExperienceBreakdown, experienceCounts } from "@/components/experience-breakdown";
import { ExperienceStories } from "@/components/experience-stories";
import { completedExperienceCount, publishedExperiences } from "@/lib/home-sharing-experiences";
import { experiencesEnabled } from "@/lib/pilot-flags";
import { MemberVerification } from "@/components/member-verification";
import { profilePromptKeys, profilePrompts } from "@/lib/profile-prompts";
import { socialLabel } from "@/lib/social-link";

import { notificationConnection } from "@/lib/bot-messages";
import type { User } from "@/db/schema";
import { onboardingReady } from "@/lib/onboarding-progress";
import { onboardingReturnPath } from "@/lib/onboarding-return";
import { PersonalMembership } from "@/components/personal-membership";
import { loadPersonalMembership, personalMembership, personalMembershipLabel } from "@/lib/personal-membership";
import { EditProfileTrigger, ProfileAccountActions } from "./controls";

export async function MemberProfile({ id, lang, owner, next }: {
  id: string; lang?: string; owner?: User; next?: string | null;
}) {
  const locale = lang === "de" ? "de" : "en";
  const de = locale === "de";
  const viewer = owner ?? await currentUser();
  if (!viewer) redirect(`/sign-in?next=/members/${id}`);

  if (!owner) requireMarketplaceAdmission(viewer, `/members/${encodeURIComponent(id)}`);

  const isSelf = viewer.id === id;
  // Profiles are for approved members, like the rest of the full details.
  if (!isSelf && !viewer.isAdmin && viewer.memberStatus !== "member") redirect("/join");

  if (isSelf && !owner) redirect(`/profile${de ? "?lang=de" : ""}`);
  const person = await getPublicProfile(id);
  if (!person || (person.isBanned && !isSelf) || (person.memberStatus !== "member" && !isSelf && !viewer.isAdmin)) {
    notFound();
  }

  const firstName = person.name?.trim().split(/\s+/)[0] || (de ? "Ein Mitglied" : "A member");
  const sharedAnswers = profilePromptKeys.flatMap((key) => {
    const reply = person.profileAnswers[key];
    return typeof reply === "string" && reply.trim() ? [{ key, answer: reply }] : [];
  });
  const db = getDb();
  const today = todayInBerlin();
  const showExperiences = experiencesEnabled() && viewer.memberStatus === "member" && !viewer.isBanned
    && person.memberStatus === "member" && !person.isBanned;
  const [reviews, experienceCount, places, searches, billingInformation] = await Promise.all([
    showExperiences ? publishedExperiences(id) : [],
    showExperiences ? completedExperienceCount(id) : 0,
    db.select({
      id: listings.id, title: listings.title, address: listings.address, neighbourhood: listings.neighbourhood, city: listings.city,
      currency: listings.currency, fixedStayCents: listings.fixedStayCents,
      fixedStayStartDay: listings.fixedStayStartDay, fixedStayEndDay: listings.fixedStayEndDay, priceNightCents: listings.priceNightCents,
      priceWeekCents: listings.priceWeekCents, priceMonthCents: listings.priceMonthCents,
    }).from(listings).innerJoin(users, eq(listings.hostId, users.id))
      .where(and(eq(listings.hostId, id), liveOfferFilter(today)))
      .orderBy(desc(listings.createdAt), desc(listings.id)),
    db.select({ request: requestFields }).from(housingRequests).innerJoin(users, eq(housingRequests.seekerId, users.id))
      .where(and(eq(housingRequests.seekerId, id), liveSearchFilter(today)))
      .orderBy(desc(housingRequests.createdAt), desc(housingRequests.id)),
    owner && !owner.isBanned ? loadPersonalMembership(id) : null,
  ]);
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
  const searchTitles = homeTypeCopy[locale].options;

  const billing = billingInformation?.billing ?? null;
  const membershipPayments = billingInformation?.payments ?? [];
  const membership = personalMembership(billing, membershipPayments, new Date());
  const editableProfile = owner && !owner.isBanned ? {
    name: owner.name, bio: owner.bio, socialUrl: owner.socialUrl, profileAnswers: owner.profileAnswers, image: owner.image,
  } : null;
  const returnTo = owner && onboardingReturnPath(owner.onboardingReturnPath);

  return (
    <div className={`mx-auto px-5 pb-8 pt-4 sm:pt-8 ${owner ? "max-w-5xl" : "max-w-2xl"}`}>
      {owner ? <h1 className="v6-h1 mb-5 text-petrol">Your profile.</h1> : <div className="mb-2"><HistoryBack fallback="/" /></div>}
      {/* One profile for everyone: host today, seeker tomorrow, same page. */}
      <header className="grid grid-cols-[clamp(8.75rem,38vw,10rem)_minmax(0,1fr)] items-center gap-3 pb-2 sm:grid-cols-[clamp(10rem,27vw,16.25rem)_minmax(0,1fr)] sm:gap-6 sm:pb-3 lg:gap-8">
        {!person.image && editableProfile ? <EditProfileTrigger profile={editableProfile} photograph />
          : <AvatarZoom name={firstName} image={person.image} size="profile" locale={locale} />}
        <div className="min-w-0 [overflow-wrap:anywhere]">
          {owner ? <h2 className="v6-h1">{person.name?.trim() || firstName}</h2> : <h1 className="v6-h1">{firstName}</h1>}
          {person.memberStatus === "member" && person.idCheckStatus === "verified" && (
            <MemberVerification locale={locale} />
          )}
          {owner && person.idCheckStatus !== "verified" && <p className="text-sm text-ink-muted">
            {person.idCheckStatus === "submitted" ? "Verification pending"
              : person.idCheckStatus === "rejected" ? "Verification needs attention" : "Identity not verified"}
          </p>}
          <p className="text-sm text-ink-muted">
            {de ? "Mitglied seit" : "Member since"} {new Date(person.createdAt).toLocaleDateString(de ? "de-DE" : "en-GB", { month: "long", year: "numeric" })}
          </p>
          {editableProfile && <EditProfileTrigger profile={editableProfile} next={next} />}
          {!isSelf && person.memberStatus === "member" && !person.isBanned && (
            <div className="mt-3">
              <ContactReveal kind="profile" memberId={id} contactName={firstName} locale={locale}
                available={person.availableOnTelegram} signedIn member={isMember(viewer)}
                onboardingAccepted={hasAcceptedOnboarding(viewer)} idCheckStatus={viewer.idCheckStatus} />
            </div>
          )}
        </div>
      </header>
      {owner && !owner.isBanned && owner.memberStatus !== "rejected" && (!onboardingReady(owner) || returnTo) && (
        <Link href={onboardingReady(owner) && returnTo ? returnTo : "/join"} className="v6-link mt-3 inline-flex min-h-11 items-center">
          {onboardingReady(owner) ? "Pick up where you left off" : "Application status"}
        </Link>
      )}
      <div className={owner ? "mt-5 grid items-start gap-6 md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] md:gap-x-8 md:gap-y-2" : undefined}>

      <section className="mt-4 max-w-prose sm:mt-6">
        <h2 className="v6-h2">{de ? "Ein bisschen über mich." : "A little about me."}</h2>
        {person.bio ? (
          <p className="mt-2 whitespace-pre-wrap text-[1rem] leading-relaxed text-ink">{person.bio}</p>
        ) : (
          <p className="mt-2 text-sm text-ink-muted">
            {isSelf ? "You haven't introduced yourself yet. A few lines go a long way." : "No introduction yet."}
          </p>
        )}
        {socialLabel(person.socialUrl) && (
          <p className="mt-3 text-sm">
            <a href={person.socialUrl!} target="_blank" rel="nofollow noopener noreferrer ugc" className="v6-link">
              {socialLabel(person.socialUrl)}
            </a>
          </p>
        )}
        {sharedAnswers.length > 0 && (
          <div className="mt-6">
          <h2 className="v6-h2">{de ? "Kleine Dinge über mich." : "Little things about me."}</h2>
          <dl aria-label="Profile questions" className="mt-2 space-y-3">
            {sharedAnswers.map(({ key, answer }) => (
              <div key={key} className="bg-paper px-3 py-2.5 sm:px-4">
                <dt className="text-sm font-medium text-petrol">{profilePrompts[key]}</dt>
                <dd className="mt-1 whitespace-pre-wrap break-words font-serif text-lg leading-relaxed text-ink-soft">{answer}</dd>
              </div>
            ))}
          </dl>
          </div>
        )}
      </section>

      {owner && <ProfileAccountActions
        telegramHandle={owner.telegramHandle}
        telegramLinked={Boolean(owner.telegramId)}
        isBanned={owner.isBanned}
        canInvite={owner.memberStatus === "member" && !owner.isBanned}
        membershipStatus={billingInformation?.available ? personalMembershipLabel(membership, billing, owner.memberStatus === "member", locale)
          : de ? "Beitrag nicht verfügbar" : "Contribution unavailable"}
        membershipTitle={de ? "Deine Mitgliedschaft" : "Your membership"}
        membershipContent={!owner.isBanned && <PersonalMembership user={owner} billing={billing} payments={membershipPayments} available={billingInformation?.available ?? false} locale={locale} />}
        invitationHidden={owner.invitedById ? owner.invitationHistoryHidden : undefined}
        notifications={owner.memberStatus === "member" && !owner.isBanned ? await notificationConnection(owner, "/profile") : undefined}
      />}
      <div>
      {places.length > 0 && (
        <section className="mt-7 sm:mt-9">
          <h2 className="v6-h2">Homes on offer.</h2>
          <ul className="mt-1 divide-y divide-line">
            {places.map((place) => {
              const fixed = readFixedStayPrice(place);
              return (
                <MemberListingRow key={place.id} href={`/listing/${place.id}${localeQuery}`}
                  title={place.title} location={areaOf(place.address, place.city, place.neighbourhood)}
                  cover={photos.find((photo) => photo.listingId === place.id)?.key ?? null}
                  periods={periods.filter((period) => period.listingId === place.id).map((period) => ({
                    startDay: Math.max(period.startDay, today), endDay: period.endDay,
                  }))}
                  price={fixed ? formatFixedStayPrice(fixed, place.currency) : place.priceMonthCents !== null ? formatRate(place.priceMonthCents, "month", place.currency)
                    : place.priceWeekCents !== null ? formatRate(place.priceWeekCents, "week", place.currency)
                    : place.priceNightCents !== null ? formatRate(place.priceNightCents, "night", place.currency) : null} locale={locale} />
              );
            })}
          </ul>
        </section>
      )}

      {searches.length > 0 && (
        <section className="mt-7 sm:mt-9">
          <h2 className="v6-h2">Home searches.</h2>
          <ul className="mt-1 divide-y divide-line">
            {searches.map(({ request }) => (
              <MemberListingRow key={request.id} href={`/requests/${request.id}${localeQuery}`}
                title={searchTitles[request.roomType]}
                location={[...request.areas.filter((area) => area !== request.city), request.city].join(", ")}
                periods={requestPeriods(request).filter(period => period.endDay > today).map(period => ({ ...period, startDay: Math.max(period.startDay, today) }))}
                preferences={[
                  `${request.guests} ${request.guests === 1 ? (de ? "Person" : "person") : (de ? "Personen" : "people")}`,
                  request.datesFlexible && (de ? "Flexible Termine" : "Flexible dates"),
                  request.needsAnmeldung && "Anmeldung",
                ].filter(Boolean).join(" · ")}
                price={request.maxBudgetCents !== null && request.budgetPeriod
                  ? `${de ? "Bis zu" : "Up to"} ${formatRate(request.maxBudgetCents, request.budgetPeriod, request.currency)}` : null}
                locale={locale} />
            ))}
          </ul>
        </section>
      )}

      {showExperiences && <section id="home-sharing-experiences" className="mt-7 scroll-mt-6">
        <h2 className="v6-h2">Homes shared. Stories told.</h2>
        {(experienceCount > 0 || reviews.length > 0) && (
          <p className="mt-2 text-sm text-ink-muted">
            {experienceCount} completed {experienceCount === 1 ? "experience" : "experiences"}
            {reviews.length > 0 && ` · ${reviews.length} published ${reviews.length === 1 ? "review" : "reviews"}`}
          </p>
        )}
        {reviews.length === 0 && <p className="mt-2 text-sm text-ink-muted">No experiences have been shared here yet.</p>}
        {reviews.length > 0 && (
          <div className="mt-3 border border-petrol/35 bg-paper px-3 pb-3 sm:px-4">
            <ExperienceBreakdown counts={experienceCounts(reviews)} personal />
          </div>
        )}
        <ExperienceStories reviews={reviews} />
      </section>}
      </div>
      </div>
    </div>
  );
}
