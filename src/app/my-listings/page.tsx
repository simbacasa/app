import { coverPosition } from "@/lib/property-details";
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
import { listingDateRange } from "@/lib/listing-detail-copy";
import { todayInBerlin } from "@/lib/dates";
import { formatRequestedPeriods } from "@/lib/request-periods";
import { MyPostsBack } from "@/components/my-posts-back";
import { myPostsOrigin, withMyPostsOrigin } from "@/lib/my-posts-navigation";
import { homeTypeCopy } from "@/lib/home-type-copy";
import { ManageMatchNotifications } from "@/components/match-notification-preference";
import { notificationConnection } from "@/lib/bot-messages";
import { PublishingQuickStart } from "@/components/publishing-quick-start";
import { ReconfirmAvailability } from "@/components/reconfirm-availability";
import Link from "next/link";
import { redirect } from "next/navigation";
import { onboardingReady } from "@/lib/onboarding-progress";
import { currentUser } from "@/lib/session";
import { getListingsByHost } from "@/lib/listings";
import { formatAllRates } from "@/lib/pricing";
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

export default async function MyListingsPage({ searchParams }: { searchParams: Promise<{ feedback?: string; lang?: string; from?: string }> }) {
  const [user, query] = await Promise.all([currentUser(), searchParams]);
  const from = myPostsOrigin(query.from);
  if (!user) redirect(`/sign-in?${new URLSearchParams({ next: withMyPostsOrigin("/my-listings", from) })}`);

  requireMarketplaceAdmission(user, withMyPostsOrigin("/my-listings", from));

  const [listings, requests, toReview, feedback, { feedback: feedbackSent, lang }] = await Promise.all([
    getListingsByHost(user.id), getRequestsBySeeker(user.id), reviewsToWrite(user.id),
    feedbackToGive(user.id), query,
  ]);
  const covers = listings.length ? await getDb().selectDistinctOn([listingPhotos.listingId], {
    listingId: listingPhotos.listingId, key: listingPhotos.r2Key,
  }).from(listingPhotos).where(inArray(listingPhotos.listingId, listings.map(listing => listing.id)))
    .orderBy(listingPhotos.listingId, listingPhotos.sortOrder, listingPhotos.id) : [];
  const coverFor = new Map(covers.map(cover => [cover.listingId, cover.key]));
  const matchConnection = requests.length ? await notificationConnection(user, withMyPostsOrigin("/my-listings", from)) : { connected: false };
  const now = new Date();
  const today = todayInBerlin(now);
  const arrangements = experiencesEnabled() && user.memberStatus === "member" ? await listMemberArrangements(user.id) : [];

  const language = lang === "de" ? "de" : "en";
  const graceLabel = listings.length || requests.length ? await listingGraceLabel(user.id, language, now) : null;
  const suggestedGuests = new Map(await Promise.all(
    listings.filter((listing) => listing.status === "published" && !listing.expired)
      .map(async (listing) => {
        const people = await guestCandidates(listing.id, user.id);
        return [listing.id, onboardingReady(user) ? people : people.map((person) => ({ ...person, telegramHandle: null }))] as const;
      }),
  ));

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
            const name = s.other.name ?? (s.asHost ? "your guest" : "your host");
            return (
              <article key={s.id} className="card p-4 sm:p-5">
                <div className="flex items-center gap-3">
                  <Avatar name={s.other.name} image={s.other.image} size={40} />
                  <div className="min-w-0">
                    <h2 className="display text-[1.375rem] leading-tight text-ink">How did the stay with {name} go?</h2>
                    <p className="text-sm text-ink-muted truncate">{s.asHost ? "Your guest at" : "Your stay at"} {s.listingTitle}</p>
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
                    <p className="font-medium truncate">{s.other.name ?? "Your " + (s.asHost ? "guest" : "host")}</p>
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

      <section aria-labelledby="sharing-title">
        <SectionHeading id="sharing-title" kind="offer">Homes you’re sharing</SectionHeading>
        {listings.length === 0 ? <EmptyPosts kind="offer" /> : (
          <div className="mt-4 space-y-3">
            {listings.map(l => {
              const href = withMyPostsOrigin(`/listing/${l.id}`, from);
              const visible = l.status !== "hidden" && l.status !== "draft";
              const confirmationDue = !l.expired && l.status === "paused" && l.pausedReason === "confirmation";
              const grace = l.status === "published" && !l.expired && !l.launchEntitled ? graceLabel?.("offer", l.id) : null;
              const status = l.status === "hidden" ? "Hidden by an admin" : l.status === "draft" ? "Draft"
                : l.status === "taken" ? "Taken" : l.expired ? "Expired" : l.status === "archived" ? "Archived"
                  : l.pausedReason === "membership_expiry" && l.status === "paused" ? (language === "de" ? "Nach Mitgliedschaftsende ausgeblendet" : "Hidden after membership ended")
                  : l.status === "paused" ? "Paused" : l.launchEntitled ? (language === "de" ? "Geschützter Startbeitrag" : "Protected launch post") : "Active";
              const dates = l.blocks.filter(block => block.endDay > today)
                .map(block => listingDateRange(block.startDay, block.endDay - 1, language)).join(" · ");
              return <ManagedPost key={l.id} kind="offer" title={l.title} href={visible ? href : undefined}
                cover={coverFor.get(l.id)} position={coverPosition(l.propertyDetails?.coverFraming)} status={grace ?? status} attention={Boolean(grace || confirmationDue || l.status === "paused" && !l.expired)}
                details={[publicPlace(l.city, [l.neighbourhood]), homeTypeCopy[language].options[l.roomType]]}
                price={l.pausedReason === "pricing_review" ? "Price review needed" : formatAllRates(l, l.currency)}
                dates={dates}
                notice={confirmationDue && <ReconfirmAvailability kind="offer" id={l.id} language={language} />}>
                {l.pausedReason === "pricing_review" && !l.expired ? (
                  <Link href={withMyPostsOrigin(`/listing/${l.id}/edit`, from)} className="btn btn-primary">Review price</Link>
                ) : <MyListingActions from={from} id={l.id} status={l.status} fixedPrice={Boolean(l.fixedStayPrice)}
                  language={language} suggestedGuests={suggestedGuests.get(l.id)} blocks={l.blocks} expired={l.expired} />}
              </ManagedPost>;
            })}
          </div>
        )}
      </section>

      <section aria-labelledby="looking-title" className="mt-9">
        <SectionHeading id="looking-title" kind="search">Homes you’re looking for</SectionHeading>
        {requests.length === 0 ? <EmptyPosts kind="search" /> : (
          <div className="mt-4 space-y-3">
            {requests.map(r => {
              const live = isActiveRequest(r);
              const status = effectiveStatus(r, today);
              const confirmationDue = status !== "expired" && status === "paused" && r.pausedReason === "confirmation";
              const grace = status === "open" && !r.launchEntitled ? graceLabel?.("search", r.id) : null;
              const label = status === "paused" && r.pausedReason === "membership_expiry" ? (language === "de" ? "Nach Mitgliedschaftsende ausgeblendet" : "Hidden after membership ended")
                : status === "open" ? r.launchEntitled ? (language === "de" ? "Geschützter Startbeitrag" : "Protected launch post") : "Active"
                : ({ paused: "Paused", expired: "Expired", found: "Found", closed: "Closed" })[status];
              const budget = r.maxBudgetCents !== null && r.budgetPeriod
                ? formatRate(r.maxBudgetCents, r.budgetPeriod, r.currency) : null;
              return <ManagedPost key={r.id} kind="search" title={`Looking for a home in ${r.city}`}
                href={withMyPostsOrigin(`/requests/${r.id}`, from)} status={grace ?? label}
                attention={Boolean(grace || confirmationDue || status === "paused")} price={budget} dates={formatRequestedPeriods(r)}
                details={[publicPlace(r.city, r.areas), homeTypeCopy[language].options[r.roomType], `${r.guests} ${r.guests === 1 ? "person" : "people"}`]}
                notice={confirmationDue && <ReconfirmAvailability kind="search" id={r.id} language={language} />}
                extra={<>
                  {live && <Link href={`/explore?${ownSearchQuery(r)}`} className="v6-link inline-flex min-h-11 items-center">See matching homes</Link>}
                  <ManageMatchNotifications requestId={r.id} initialMode={r.matchNotificationMode} connection={matchConnection} />
                </>}>
                <RequestActions management from={from} language={language} id={r.id} status={status}
                  coveredPeriods={r.coveredPeriods?.filter(period => period.endDay > today)} datesPassed={r.checkOut <= today} />
              </ManagedPost>;
            })}
          </div>
        )}
      </section>
    </div>
  );
}

function publicPlace(city: string, areas: (string | null)[]) {
  return [city, ...areas.filter(area => area && area.toLowerCase() !== city.toLowerCase())].join(", ");
}

function SectionHeading({ id, kind, children }: { id: string; kind: "offer" | "search"; children: string }) {
  return <header className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-2">
    <h2 id={id} className="v6-h2 text-petrol">{children}</h2>
    <PublishingQuickStart kind={kind} className="btn btn-primary shrink-0">{kind === "offer" ? "+ Share a home" : "+ Post your search"}</PublishingQuickStart>
  </header>;
}

function EmptyPosts({ kind }: { kind: "offer" | "search" }) {
  return <div className="mt-4 flex items-start gap-3">
    <PostIcon kind={kind} />
    <div>
      <p className="v6-h2 text-petrol">Nothing here just yet.</p>
      <p className="mt-1 text-sm text-ink-muted">{kind === "offer"
        ? "Have a home or room that's free for a while? Share it with the community."
        : "Let the community know what kind of home you're looking for."}</p>
    </div>
  </div>;
}

function PostIcon({ kind }: { kind: "offer" | "search" }) {
  return <Image alt="" width={32} height={32} unoptimized
    src={kind === "offer" ? "/landing/welcome-house.png" : "/icons/navigation/explore.png"}
    className="size-8 shrink-0 object-contain [image-rendering:pixelated]" />;
}

function ManagedPost({ kind, title, href, cover, position, status, attention, details, price, dates, notice, extra, children }: {
  kind: "offer" | "search"; title: string; href?: string; cover?: string; position?: string; status: string; attention: boolean;
  details: string[]; price: string | null; dates: string; notice?: ReactNode; extra?: ReactNode; children: ReactNode;
}) {
  const visual = cover ? <span className="block border border-line bg-paper p-1 pb-2.5 shadow-sm">
    <ListingPhotograph src={photoUrl(cover, 400)} position={position} className="block aspect-[4/3] w-full object-cover" />
  </span> : <span className="grid aspect-square place-items-center border border-line bg-background"><PostIcon kind={kind} /></span>;
  return <article className="pinned-listing border border-petrol/55 bg-paper p-3 pt-5 shadow-[2px_2px_0_var(--color-line-strong)] sm:p-4">
    <div className={`grid items-start gap-3 sm:gap-4 ${cover ? "grid-cols-[clamp(4.3125rem,22vw,8.625rem)_minmax(0,1fr)]" : "grid-cols-[clamp(3.75rem,19vw,7.5rem)_minmax(0,1fr)]"}`}>
      {href ? <Link href={href} aria-label={`View ${title}`}>{visual}</Link> : visual}
      <div className="min-w-0">
        <p className={`inline-flex items-center gap-1 text-xs ${attention ? "text-flexible" : status === "Active" ? "text-petrol" : "text-ink-muted"}`}>
          <Icon name={attention ? "calendar" : status === "Active" ? "verified" : "room"} className="size-3.5" />{status}
        </p>
        <h3 className="v6-h2 text-petrol [overflow-wrap:anywhere]">
          {href ? <Link href={href} className="hover:underline underline-offset-2">{title}</Link> : title}
        </h3>
        <p className="mt-1 text-sm text-ink-muted">{details.join(" · ")}</p>
        {price && <p className="mt-1 text-sm font-semibold text-petrol">{price}</p>}
        {dates && <p className="mt-1 flex items-start gap-1.5 text-sm text-ink-muted">
          <Icon name="calendar" className="mt-0.5 size-4 shrink-0 text-petrol" />{dates}
        </p>}
      </div>
    </div>
    {notice}
    <div className="mt-3 flex flex-wrap items-start gap-x-3 gap-y-1">
      <div className="min-w-0">{children}</div>
      {href && <Link href={href} className="v6-link inline-flex min-h-11 items-center text-sm">View post ›</Link>}
    </div>
    {extra && <div className="mt-2">{extra}</div>}
  </article>;
}

async function listingGraceLabel(userId: string, language: "en" | "de", now: Date) {
  const cutoff = new Date(now.getTime() - LISTING_GRACE_DAYS * 86_400_000);
  const rows = await getSql()<{ kind: "offer" | "search"; post_id: number; ends_at: Date }[]>`
    SELECT DISTINCT e.kind, e.post_id, paid.ends_at
    FROM listing_publication_entitlements e
    CROSS JOIN LATERAL (
      SELECT max(p.ends_at) AS ends_at FROM publishing_memberships p
      WHERE p.user_id = e.user_id AND p.starts_at <= ${now}
    ) paid
    WHERE e.user_id = ${userId} AND e.source IN ('paid', 'grace')
      AND paid.ends_at <= ${now} AND paid.ends_at > ${cutoff}
  `;
  const format = new Intl.DateTimeFormat(language === "de" ? "de-DE" : "en-GB", {
    dateStyle: "medium", timeZone: "Europe/Berlin",
  });
  const ends = new Map(rows.map(row => [`${row.kind}:${row.post_id}`, new Date(row.ends_at.getTime() + LISTING_GRACE_DAYS * 86_400_000)]));
  return (kind: "offer" | "search", id: number) => {
    const end = ends.get(`${kind}:${id}`);
    if (!end) return null;
    return language === "de" ? `Wird am ${format.format(end)} ausgeblendet` : `Will be hidden on ${format.format(end)}`;
  };
}
