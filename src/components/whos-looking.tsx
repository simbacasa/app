import { PreviewContactRow } from "@/components/member-contact-row";
import { canSeeNames } from "@/lib/access";
import { currentUser } from "@/lib/session";
import { FitReasons } from "@/components/listing-card";
import { AllPlacesLink } from "@/components/explore/all-places-link";
import { HomeSearchCard } from "@/components/home-search-card";
import { byFit, criteriaForListing, matchPeople } from "@/lib/people-search";
import { formatRate } from "@/lib/pricing";
import { listMemberSearches, REQUEST_ROOM_LABEL } from "@/lib/requests";

/** Under "Your home is up.": members whose search this new home fits. */
export async function WhosLooking({ listing }: { listing: Parameters<typeof criteriaForListing>[0] & { city: string } }) {
  const viewer = await currentUser();
  const rows = (await listMemberSearches()).map(({ request, member }) => ({ ...request, member }));
  const { exact, near } = matchPeople(rows, { ...criteriaForListing(listing), requireKnownBudget: false });
  // Nobody exactly yet: the closest ones, each saying what doesn't fit.
  const shown = (exact.length > 0 ? exact : byFit(near)).slice(0, 3);
  return (
    <section aria-labelledby="whos-looking" className="mb-8 max-w-2xl">
      <h2 id="whos-looking" className="v6-h2">Who&apos;s looking for these dates</h2>
      <p className="mt-1.5 text-sm text-ink-muted">
        {exact.length === 0
          ? near.length > 0
            ? "Nobody's search fits it exactly yet. These come close, plans are sometimes flexible."
            : `Nobody's search fits it yet. New searches in ${listing.city} will find your home.`
          : `${exact.length} ${exact.length === 1 ? "member is" : "members are"} looking in ${listing.city} at these dates.`}
      </p>
      {shown.length > 0 && (
        <div className="mt-4 space-y-3">
          {shown.map(({ request: r, reasons }) => (
            <div key={r.id}>
              <HomeSearchCard href={`/requests/${r.id}`} member={canSeeNames(viewer) ? r.member : undefined}
                footer={<PreviewContactRow kind="search" listingId={r.id} member={r.member} viewer={viewer} />}
                city={r.city} checkIn={r.checkIn} checkOut={r.checkOut} openEndedMinimumNights={r.openEndedMinimumNights} requestedPeriods={r.requestedPeriods} flexibleDuration={r.flexibleDuration} guests={r.guests}
                roomLabel={REQUEST_ROOM_LABEL[r.roomType]} areas={r.areas} note={r.note}
                budget={r.maxBudgetCents !== null && r.budgetPeriod ? formatRate(r.maxBudgetCents, r.budgetPeriod, r.currency) : null} />
              <FitReasons plain reasons={reasons} />
            </div>
          ))}
        </div>
      )}
      <AllPlacesLink href="/explore?tab=people" className="v6-link action-text mt-3 inline-flex min-h-11 items-center text-sm">
        See everyone who&apos;s looking ›
      </AllPlacesLink>
    </section>
  );
}
