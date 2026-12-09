import Link from "next/link";
import { HomeSearchCard } from "@/components/home-search-card";
import { criteriaForListing, matchPeople } from "@/lib/people-search";
import { formatRate } from "@/lib/pricing";
import { listMemberSearches, REQUEST_ROOM_LABEL } from "@/lib/requests";

/** Under "Your home is up.": members whose search this new home fits. */
export async function WhosLooking({ listing }: { listing: Parameters<typeof criteriaForListing>[0] & { city: string } }) {
  const rows = (await listMemberSearches()).map(({ request, member }) => ({ ...request, member }));
  const { exact, near } = matchPeople(rows, criteriaForListing(listing));
  // Nobody exactly yet: the closest ones, each saying what doesn't fit.
  const shown = (exact.length > 0 ? exact : near).slice(0, 3);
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
              <HomeSearchCard href={`/requests/${r.id}`} member={r.member}
                city={r.city} checkIn={r.checkIn} checkOut={r.checkOut} guests={r.guests}
                roomLabel={REQUEST_ROOM_LABEL[r.roomType]} areas={r.areas} note={r.note}
                budget={r.maxBudgetCents !== null && r.budgetPeriod ? formatRate(r.maxBudgetCents, r.budgetPeriod, r.currency) : null} />
              {reasons.length > 0 && (
                <p className="mt-2 border-l-2 border-gold pl-3 text-sm text-ink">{reasons.join(" · ")}</p>
              )}
            </div>
          ))}
        </div>
      )}
      <Link href="/explore?tab=people" className="v6-link mt-3 inline-flex min-h-11 items-center text-sm">
        See everyone who&apos;s looking ›
      </Link>
    </section>
  );
}
