import Link from "next/link";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/session";
import { getListingsByHost } from "@/lib/listings";
import { formatAllRates } from "@/lib/pricing";
import { MyListingActions } from "@/components/my-listing-actions";
import { getRequestsBySeeker, effectiveStatus } from "@/lib/requests";
import { formatRange, todayInBerlin, fromDayNumber } from "@/lib/dates";
import { guestCandidates, reviewsToWrite } from "@/lib/stays";
import { Avatar } from "@/components/avatar";
import { RequestStatusBadge } from "@/components/request-status-badge";
import { isLaunchFree } from "@/lib/publishing-rights";
import { RequestActions } from "@/components/request-actions";
import { HomeSearchCard } from "@/components/home-search-card";
import { PostKind } from "@/components/post-kind";
import { formatRate } from "@/lib/pricing";
import { introductionsEnabled } from "@/lib/pilot-flags";

const ROOM_LABEL = {
  either: "A room or a flat",
  whole_flat: "A whole flat",
  shared: "A room in a shared flat",
} as const;

export const dynamic = "force-dynamic";
export const metadata = { title: "My posts · SimbaCasa" };

export default async function MyListingsPage() {
  const user = await currentUser();
  if (!user) redirect("/sign-in?next=/my-listings");

  const [listings, requests, toReview] = await Promise.all([
    getListingsByHost(user.id), getRequestsBySeeker(user.id), reviewsToWrite(user.id),
  ]);
  const today = todayInBerlin();
  // Who to offer when marking a place taken: the members who asked about it.
  const candidates = new Map(await Promise.all(
    listings.filter((l) => l.status === "published")
      .map(async (l) => [l.id, await guestCandidates(l.id, user.id)] as const),
  ));

  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      {introductionsEnabled() && (
        <Link href="/introductions" className="v6-link mb-6 inline-flex min-h-11 items-center">Introductions (prototype)</Link>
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
        <Link href="/new" className="btn btn-primary">Share a home</Link>
      </div>

      {listings.length === 0 ? (
        <div className="card p-8 mt-6 text-center">
          <p className="display text-[1.375rem]">Nothing here just yet.</p>
          <p className="mt-1 text-sm text-ink-muted">Have a room or a flat free for a while? Share it with people who&apos;ll look after it.</p>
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
                  {formatAllRates(l, l.currency)}
                </p>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {l.status === "taken" && <span className="badge bg-paper text-ink-soft border border-line">Taken</span>}
                  {l.status === "hidden" && <span className="badge bg-flinta-soft text-flinta">Hidden by an admin</span>}
                  {l.status === "paused" && (
                    <span className="badge bg-flexible-soft text-flexible">
                      {l.pausedReason === "membership" ? "Paused: membership ended" : "Paused: confirm it's still available"}
                    </span>
                  )}
                  {isLaunchFree(l) && <span className="badge bg-paper text-ink-soft border border-line">Free launch listing</span>}
                  {l.expired && l.status === "published" && (
                    <span className="badge bg-flexible-soft text-flexible">Dates have passed</span>
                  )}
                </div>
              </div>
              <div className="mt-4">
                <MyListingActions id={l.id} status={l.status}
                                  candidates={candidates.get(l.id) ?? []}
                                  lastDay={l.lastDay !== null ? fromDayNumber(l.lastDay) : null} />
              </div>
            </article>
          ))}
        </div>
      )}

      <div className="mt-12 flex items-center justify-between gap-4">
        <h2 className="v3-title text-[clamp(1.75rem,1.4rem+1.4vw,2.25rem)]">Homes you&apos;re looking for</h2>
        <Link href="/requests/new" className="btn btn-primary">Introduce yourself</Link>
      </div>

      {requests.length === 0 ? (
        <div className="card p-8 mt-6 text-center">
          <p className="display text-[1.375rem]">Nothing here just yet.</p>
          <p className="mt-1 text-sm text-ink-muted">Looking for somewhere? Post a home search and see the homes that match.</p>
        </div>
      ) : (
        <div className="mt-6 space-y-3">
          {requests.map((r) => (
            <HomeSearchCard key={r.id} href={`/requests/${r.id}`}
              member={{ name: user.name, image: user.image, idChecked: user.idCheckStatus === "verified" }}
              city={r.city} checkIn={r.checkIn} checkOut={r.checkOut} guests={r.guests}
              roomLabel={ROOM_LABEL[r.roomType]}
              budget={r.maxBudgetCents !== null && r.budgetPeriod !== null
                ? formatRate(r.maxBudgetCents, r.budgetPeriod, r.currency) : null}
              note={r.note} areas={r.areas}
              aside={<RequestStatusBadge status={effectiveStatus(r, today)} />}
              footer={
                // The same buttons as on the request's own page, like My places.
                <RequestActions id={r.id} status={effectiveStatus(r, today)} datesPassed={r.checkOut <= today} />
              } />
          ))}
        </div>
      )}
    </div>
  );
}
