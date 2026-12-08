import { HistoryBack } from "@/components/v6/history-back";
import Link from "next/link";
import { redirect } from "next/navigation";
import { WindowTitleBar } from "@/components/v6/window-title-bar";
import { HomeSearchCard } from "@/components/home-search-card";
import { formatRate } from "@/lib/pricing";
import { listMemberSearches, REQUEST_ROOM_LABEL } from "@/lib/requests";
import { currentUser, isMember } from "@/lib/session";

export const dynamic = "force-dynamic";
export const metadata = { title: "People looking · SimbaCasa" };

export default async function MemberSearchesPage() {
  const viewer = await currentUser();
  if (!viewer) redirect("/sign-in?next=/requests");

  if (!isMember(viewer) || viewer.isBanned) {
    return (
      <main className="mx-auto max-w-3xl px-5 py-8">
        <div className="mb-2"><HistoryBack fallback="/search" /></div>
        <h1 className="v6-h1">People looking</h1>
        <p className="mt-4 text-ink-muted">Home searches are visible to approved SimbaCasa members.</p>
        <Link href="/search" className="v6-link mt-4 inline-block">Browse homes</Link>
      </main>
    );
  }

  const searches = await listMemberSearches();
  return (
    <main className="mx-auto max-w-3xl px-5 py-8">
      <div className="mb-2"><HistoryBack fallback="/search" /></div>
      <div className="border border-petrol-deep bg-[#FFFCF6]">
        <WindowTitleBar label={<h1 className="py-1 text-2xl">People looking</h1>} />
        <div className="flex justify-end p-3">
          <Link href="/requests/new" className="btn btn-primary">Post a home search</Link>
        </div>
      </div>
      {searches.length === 0 ? (
        <p className="mt-6 text-ink-muted">There are no open home searches yet.</p>
      ) : (
        <div className="mt-6 space-y-3">
          {searches.map(({ request, member }) => (
            <HomeSearchCard key={request.id} href={`/requests/${request.id}`} member={member}
              city={request.city} checkIn={request.checkIn} checkOut={request.checkOut} guests={request.guests}
              roomLabel={REQUEST_ROOM_LABEL[request.roomType]} areas={request.areas} note={request.note}
              budget={request.maxBudgetCents !== null && request.budgetPeriod
                ? formatRate(request.maxBudgetCents, request.budgetPeriod, request.currency) : null} />
          ))}
        </div>
      )}
    </main>
  );
}
