import { supportPreviewEnabled } from "@/lib/support-preview";
import { ReportButton } from "@/components/report-button";
import { cookies } from "next/headers";
import { legalLanguage, legalLanguageCookie } from "@/lib/legal-language";
import { noticeGlobeApplicationAction } from "@/lib/noticeglobe-application";
import { requireVerifiedMarketplace } from "@/lib/access";
import { publishedSearchHomeTypes } from "@/lib/home-type-copy";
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
import { profilePromptKeys, profilePrompts, profilePromptsDe } from "@/lib/profile-prompts";
import { socialLabel } from "@/lib/social-link";

import type { User } from "@/db/schema";
import { onboardingReady } from "@/lib/onboarding-progress";
import { onboardingReturnPath } from "@/lib/onboarding-return";
import { pendingAccountEmail } from "@/lib/account-email";
import { PersonalMembership } from "@/components/personal-membership";
import { loadPersonalMembership } from "@/lib/personal-membership";
import { EditProfileTrigger, ProfileAccountActions } from "./controls";

export async function MemberProfile({ id, lang, owner, next }: {
  id: string; lang?: string; owner?: User; next?: string | null;
}) {
  const locale = lang === "de" ? "de" : "en";
  const de = locale === "de";
  const viewer = owner ?? await currentUser();
  if (!viewer) redirect(`/sign-in?next=/members/${id}`);

  if (viewer.isBanned && !owner) notFound();
  const isSelf = viewer.id === id;
  if (!isSelf) requireVerifiedMarketplace(viewer, `/members/${encodeURIComponent(id)}`, de);

  if (isSelf && !owner) redirect(`/profile${de ? "?lang=de" : ""}`);
  const person = await getPublicProfile(id);
  if (!person || (person.isBanned && !isSelf) || (person.memberStatus !== "member" && !isSelf)) {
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
  const [reviews, experienceCount, places, searches, billingInformation, pendingEmail] = await Promise.all([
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
    owner && !owner.isBanned ? pendingAccountEmail(id).catch(() => undefined) : undefined,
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
  const searchTitles = publishedSearchHomeTypes[locale];
  const application = owner && !onboardingReady(owner) ? noticeGlobeApplicationAction(owner, locale) : null;

  const billing = billingInformation?.billing ?? null;
  const membershipPayments = billingInformation?.payments ?? [];
  const membershipLocale = owner ? legalLanguage((await cookies()).get(legalLanguageCookie)?.value ?? locale) : locale;
  const editableProfile = owner && !owner.isBanned ? {
    name: owner.name, bio: owner.bio, socialUrl: owner.socialUrl, profileAnswers: owner.profileAnswers, image: owner.image,
  } : null;
  const returnTo = owner && onboardingReturnPath(owner.onboardingReturnPath);
  const displayName = isSelf ? person.name?.trim() || firstName : firstName;
  const headings = de ? {
    about: isSelf ? "Ein bisschen über mich." : `Ein bisschen über ${firstName}.`,
    prompts: isSelf ? "Kleine Dinge über mich." : `Kleine Dinge über ${firstName}.`,
    offers: isSelf ? "Wohnraum, den ich teile." : `Wohnraum, den ${firstName} teilt.`,
    searches: isSelf ? "Wohnraum, den ich suche." : `Wohnraum, den ${firstName} sucht.`,
  } : {
    about: isSelf ? "A little about me." : `A little about ${firstName}.`,
    prompts: isSelf ? "Little things about me." : `Little things about ${firstName}.`,
    offers: isSelf ? "Homes I’m sharing." : `Homes ${firstName} is sharing.`,
    searches: isSelf ? "Homes I’m looking for." : `Homes ${firstName} is looking for.`,
  };

  const showSupport = Boolean(owner && !owner.isBanned && supportPreviewEnabled());

  return (
    <div className={`mx-auto max-w-3xl px-4 pb-5 pt-4 sm:px-5 sm:pt-6${showSupport ? " lg:max-w-5xl" : ""}`} lang={locale}>
      {owner ? <h1 className="v6-h1 mb-4 text-petrol">{de ? "Dein Profil." : "Your profile."}</h1> : <div className="mb-2"><HistoryBack fallback="/" /></div>}
      {/* One profile for everyone: host today, seeker tomorrow, same page. */}
      <header className="grid grid-cols-[clamp(6.75rem,32vw,9rem)_minmax(0,1fr)] items-center gap-3 sm:grid-cols-[10rem_minmax(0,1fr)] sm:gap-6">
        {!person.image && editableProfile ? <EditProfileTrigger de={de} profile={editableProfile} photograph />
          : <AvatarZoom name={firstName} image={person.image} size="profile" locale={locale} />}
        <div className="min-w-0 [overflow-wrap:anywhere]">
          {owner ? <h2 className="v6-h1">{displayName}</h2> : <h1 className="v6-h1">{displayName}</h1>}
          <p className="text-sm text-ink-muted">
            {de ? "Mitglied seit" : "Member since"} {new Date(person.createdAt).toLocaleDateString(de ? "de-DE" : "en-GB", { month: "long", year: "numeric" })}
          </p>
          {editableProfile && <EditProfileTrigger de={de} profile={editableProfile} next={next} />}
          {!isSelf && person.memberStatus === "member" && !person.isBanned && (
            <div className="mt-3">
              <ContactReveal kind="profile" memberId={id} contactName={firstName} locale={locale}
                available={person.availableOnTelegram} signedIn member={isMember(viewer)}
                onboardingAccepted={hasAcceptedOnboarding(viewer)} idCheckStatus={viewer.idCheckStatus} />
            </div>
          )}
        </div>
      </header>
      {owner && <ProfileAccountActions
        supportHref={showSupport ? (de ? "/profile/support?lang=de" : "/profile/support") : undefined}
        telegramHandle={owner.telegramHandle}
        telegramLinked={Boolean(owner.telegramId)}
        isBanned={owner.isBanned}
        canInvite={onboardingReady(owner)}
        accountEmail={owner.accountEmail}
        pendingEmail={pendingEmail}
        suggestedEmail={billing?.email || (owner.emailVerified && !owner.email.endsWith(".invalid") ? owner.email : undefined)}
        verificationStatus={owner.idCheckStatus}
        de={de}
        membershipTitle={membershipLocale === "de" ? "Deine Mitgliedschaft" : "Your membership"}
        membershipContent={!owner.isBanned && <PersonalMembership user={owner} billing={billing} payments={membershipPayments} available={billingInformation?.available ?? false} locale={membershipLocale} />}
        invitationHidden={owner.invitedById ? owner.invitationHistoryHidden : undefined}
      />}
      {application && <section className="special-window mt-4 border border-petrol bg-paper p-4" aria-label={de ? "Deine Bewerbung" : "Your application"}>
        <p className="text-sm">{application.message}</p>
        <Link href={application.href} className="v6-link inline-flex min-h-11 items-center">{application.label}</Link>
      </section>}
      {owner && !application && !owner.isBanned && owner.memberStatus !== "rejected" && (!onboardingReady(owner) || returnTo) && (
        <Link href={onboardingReady(owner) && returnTo ? returnTo : "/join"} className="v6-link mt-3 inline-flex min-h-11 items-center">
          {onboardingReady(owner) ? (de ? "Dort weitermachen, wo du aufgehört hast" : "Pick up where you left off") : (de ? "Stand deiner Bewerbung" : "Application status")}
        </Link>
      )}

      <section className="mt-5 sm:mt-6">
        <h2 className="v6-h2">{headings.about}</h2>
        {person.bio ? (
          <p className="mt-2 max-w-prose whitespace-pre-wrap text-[1rem] leading-relaxed text-ink">{person.bio}</p>
        ) : (
          <p className="mt-2 text-sm text-ink-muted">
            {isSelf
              ? (de ? "Du hast dich noch nicht vorgestellt. Ein paar Zeilen genügen." : "You haven't introduced yourself yet. A few lines go a long way.")
              : (de ? "Noch keine Vorstellung." : "No introduction yet.")}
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
          <div className="mt-5">
          <h2 className="v6-h2">{headings.prompts}</h2>
          <dl aria-label={de ? "Profilfragen" : "Profile questions"} className="mt-2 max-w-prose divide-y divide-line">
            {sharedAnswers.map(({ key, answer }) => (
              <div key={key} className="py-2">
                <dt className="text-sm font-medium text-petrol">{(de ? profilePromptsDe : profilePrompts)[key]}</dt>
                <dd className="mt-1 whitespace-pre-wrap break-words font-serif text-lg leading-relaxed text-ink-soft">{answer}</dd>
              </div>
            ))}
          </dl>
          </div>
        )}
      </section>

      {places.length > 0 && (
        <section className="mt-5 sm:mt-7">
          <h2 className="v6-h2">{headings.offers}</h2>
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
        <section className="mt-5 sm:mt-7">
          <h2 className="v6-h2">{headings.searches}</h2>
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

      {showExperiences && <section id="home-sharing-experiences" className="mt-5 scroll-mt-6 sm:mt-7">
        <h2 className="v6-h2">Home sharing experiences.</h2>
        <p className="mt-2 text-sm text-ink-muted">
          {experienceCount} completed {experienceCount === 1 ? "experience" : "experiences"}
          {" · "}{reviews.length} published {reviews.length === 1 ? "review" : "reviews"}
        </p>
        {reviews.length === 0 && <p className="mt-2 text-sm text-ink-muted">No experiences have been shared here yet.</p>}
        {reviews.length > 0 && <ExperienceBreakdown counts={experienceCounts(reviews)} personal />}
        <ExperienceStories reviews={reviews} ownProfile={isSelf} />
      </section>}
      {!isSelf && <ReportButton kind="member" memberId={id} />}
    </div>
  );
}
