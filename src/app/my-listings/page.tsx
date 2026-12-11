import { homeTypeCopy } from "@/lib/home-type-copy";
import { ManageMatchNotifications } from "@/components/match-notification-preference";
import { notificationConnection } from "@/lib/bot-messages";
import { explorePublishingCopy } from "@/lib/explore-copy";
import { confirmationStage } from "@/lib/listing-reconfirmation";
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
import { formatRange, todayInBerlin } from "@/lib/dates";
import { guestCandidates, reviewsToWrite } from "@/lib/stays";
import { feedbackToGive } from "@/lib/stay-feedback";
import { StayFeedbackForm } from "@/components/stay-feedback-form";
import { Avatar } from "@/components/avatar";
import { RequestStatusBadge } from "@/components/request-status-badge";
import { RequestActions } from "@/components/request-actions";
import { HomeSearchCard } from "@/components/home-search-card";
import { PostKind } from "@/components/post-kind";
import { formatRate } from "@/lib/pricing";

export const dynamic = "force-dynamic";
export const metadata = { title: "My Posts · SimbaCasa" };

export default async function MyListingsPage({ searchParams }: { searchParams: Promise<{ feedback?: string; lang?: string }> }) {
  const user = await currentUser();
  if (!user) redirect("/sign-in?next=/my-listings");

  const [listings, requests, toReview, feedback, { feedback: feedbackSent, lang }] = await Promise.all([
    getListingsByHost(user.id), getRequestsBySeeker(user.id), reviewsToWrite(user.id),
    feedbackToGive(user.id), searchParams,
  ]);
  const matchConnection = requests.length ? await notificationConnection(user, "/my-listings") : { connected: false };
  const now = new Date();
  const today = todayInBerlin(now);
  const due = (confirmedAt: Date | null) => confirmedAt && confirmationStage(confirmedAt, now) !== "current";
  const language = lang === "de" ? "de" : "en";
  const suggestedGuests = new Map(await Promise.all(
    listings.filter((listing) => listing.status === "published" && !listing.expired)
      .map(async (listing) => {
        const people = await guestCandidates(listing.id, user.id);
        return [listing.id, onboardingReady(user) ? people : people.map((person) => ({ ...person, telegramHandle: null }))] as const;
      }),
  ));

  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      {feedbackSent === "sent" && (
        <p className="mb-8 text-[0.9375rem] text-ink" role="status">Thank you. The SimbaCasa team will read it.</p>
      )}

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
                <div className="mt-4"><StayFeedbackForm stayId={s.id} onSavedHref="/my-listings?feedback=sent" /></div>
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
                <Link href={`/stays/${s.id}/review`} className="btn btn-gold w-full mt-4">
                  Write a review
                </Link>
              </article>
            ))}
          </div>
        </section>
      )}

      <div className="flex items-center justify-between gap-4">
        <h1 className="v3-title text-[clamp(1.75rem,1.4rem+1.4vw,2.25rem)]">Homes you&apos;re sharing</h1>
        <PublishingQuickStart kind="offer" className="btn btn-primary">Share a home</PublishingQuickStart>
      </div>

      {listings.length === 0 ? (
        <div className="card p-8 mt-6 text-center">
          <p className="display text-[1.375rem]">Nothing here just yet.</p>
          <p className="mt-1 text-sm text-ink-muted">Have a home or room free for a while? Share it with people who&apos;ll look after it.</p>
        </div>
      ) : (
        <div className="mt-6 space-y-3">
          {listings.map((l) => (
            <article key={l.id} className="card p-4">
              <div className="min-w-0">
                <PostKind kind="offer" />
                <Link href={`/listing/${l.id}`} className="mt-1 block text-title font-semibold hover:underline underline-offset-2">
                  {l.title}
                </Link>
                <p className="mt-0.5 text-sm text-ink-soft">
                  {l.pausedReason === "pricing_review" ? "Price review needed" : formatAllRates(l, l.currency)}
                </p>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {l.status === "published" && !l.expired && <span className="text-xs text-ink-muted">{language === "de" ? "Aktiv" : "Active"}</span>}
                  {l.status === "taken" && <span className="badge action-meta bg-paper text-ink-soft border border-line">Taken</span>}
                  {l.status === "hidden" && <span className="badge action-meta bg-flinta-soft text-flinta">Hidden by an admin</span>}
                  {l.status === "paused" && !l.expired && (
                    <span className="badge action-meta bg-flexible-soft text-flexible">{l.pausedReason === "confirmation" ? "Paused: confirmation needed" : "Paused"}</span>
                  )}
                  {l.expired && (l.status === "published" || l.status === "archived" || l.status === "paused") && (
                    <span className="badge action-meta bg-flexible-soft text-flexible">Dates have passed</span>
                  )}
                </div>
              </div>
              {(l.status === "published" || l.status === "paused") && !l.expired && (
                <p className="mt-2 text-sm text-ink-muted">
                  {l.blocks.filter((block) => block.endDay > today)
                    .map((block) => formatRange(Math.max(block.startDay, today), block.endDay)).join(" · ")}
                </p>
              )}
              <div className="mt-4">
                {((l.status === "published" && due(l.availabilityConfirmedAt)) || (l.status === "paused" && l.pausedReason === "confirmation")) && !l.expired && <ReconfirmAvailability kind="offer" id={l.id} language={language} />}
                {l.pausedReason === "pricing_review" && !l.expired ? (
                  <Link href={`/listing/${l.id}/edit`} className="btn btn-primary">Review price</Link>
                ) : <MyListingActions id={l.id} status={l.status} fixedPrice={Boolean(l.fixedStayPrice)}
                                  language={language} suggestedGuests={suggestedGuests.get(l.id)}
                                  blocks={l.blocks} expired={l.expired} />}
              </div>
            </article>
          ))}
        </div>
      )}

      <div className="mt-12 flex items-center justify-between gap-4">
        <h2 className="v3-title text-[clamp(1.75rem,1.4rem+1.4vw,2.25rem)]">Homes you&apos;re looking for</h2>
        <PublishingQuickStart kind="search" className="btn btn-primary">{explorePublishingCopy.en.search}</PublishingQuickStart>
      </div>

      {requests.length === 0 ? (
        <div className="card p-8 mt-6 text-center">
          <p className="display text-[1.375rem]">Nothing here just yet.</p>
          <p className="mt-1 text-sm text-ink-muted">Looking for somewhere? Post a public home search and see the homes that match.</p>
        </div>
      ) : (
        <div className="mt-6 space-y-3">
          {requests.map((r) => (
            <HomeSearchCard key={r.id} href={`/requests/${r.id}`} editorialTitle={false}
              member={{ name: user.name, image: user.image, idChecked: user.idCheckStatus === "verified" }}
              city={r.city} checkIn={r.checkIn} checkOut={r.checkOut} requestedPeriods={r.requestedPeriods} guests={r.guests}
              roomLabel={homeTypeCopy.en.options[r.roomType]}
              budget={r.maxBudgetCents !== null && r.budgetPeriod !== null
                ? formatRate(r.maxBudgetCents, r.budgetPeriod, r.currency) : null}
              note={r.note} areas={r.areas}
              aside={<RequestStatusBadge status={effectiveStatus(r, today)} />}
              footer={
                <>
                  {isActiveRequest(r) && (
                    <Link href={`/explore?${ownSearchQuery(r)}`} className="btn btn-secondary mb-2">
                      See matching homes
                    </Link>
                  )}
                  {((isActiveRequest(r) && due(r.availabilityConfirmedAt)) || (r.status === "paused" && r.pausedReason === "confirmation" && r.checkOut > today)) && <ReconfirmAvailability kind="search" id={r.id} language={language} />}
                  <ManageMatchNotifications requestId={r.id} initialMode={r.matchNotificationMode} connection={matchConnection} />
                  <RequestActions language={language} id={r.id} status={effectiveStatus(r, today)} coveredPeriods={r.coveredPeriods?.filter(period => period.endDay > today)} datesPassed={r.checkOut <= today} />
                </>
              } />
          ))}
        </div>
      )}
    </div>
  );
}
