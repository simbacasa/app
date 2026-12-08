import { ExploreNavigation } from "@/components/explore-navigation";
import { HistoryBack } from "@/components/v6/history-back";
import { HomeSearchCard } from "@/components/home-search-card";
import { formatRate } from "@/lib/pricing";
import { listMemberSearches, REQUEST_ROOM_LABEL } from "@/lib/requests";
import { currentUser, isMember } from "@/lib/session";

export const dynamic = "force-dynamic";
export const metadata = { title: "Find someone to host · SimbaCasa" };

export default async function MemberSearchesPage() {
  const viewer = await currentUser();
  const showMemberDetails = Boolean(viewer && !viewer.isBanned && isMember(viewer));
  const searches = await listMemberSearches();
  return (
    <main className="mx-auto max-w-2xl px-5 pt-4 pb-10 lg:pt-10">
      <div className="mb-2"><HistoryBack fallback="/search" /></div>
      <ExploreNavigation active="/requests" />
      <h1 className="v6-h1 mt-2">Find someone to host.</h1>
      <p className="mt-2 max-w-md text-[0.9375rem] text-ink-muted">
        See where members are looking and when they need a place.
      </p>
      {searches.length === 0 ? (
        <p className="mt-6 text-ink-muted">There are no open home searches yet.</p>
      ) : (
        <div className="mt-6 space-y-3">
          {searches.map(({ request, member }) => (
            <HomeSearchCard key={request.id} href={`/requests/${request.id}`} member={showMemberDetails ? member : undefined}
              city={request.city} checkIn={request.checkIn} checkOut={request.checkOut} guests={request.guests}
              roomLabel={REQUEST_ROOM_LABEL[request.roomType]} areas={showMemberDetails ? request.areas : undefined}
              note={showMemberDetails ? request.note : undefined}
              budget={request.maxBudgetCents !== null && request.budgetPeriod
                ? formatRate(request.maxBudgetCents, request.budgetPeriod, request.currency) : null} />
          ))}
        </div>
      )}
    </main>
  );
}
