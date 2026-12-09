import { NavTab } from "@/components/v6/nav-tab";
import { canSeeNames, requireSignedIn } from "@/lib/access";
import { BackLink } from "@/components/v6/back-link";
import { notFound } from "next/navigation";
import Link from "next/link";
import { Moment } from "@/components/v6/moment";
import { ContactReveal } from "@/components/contact-reveal";
import { hasAcceptedOnboarding } from "@/lib/onboarding-progress";
import { getDb } from "@/db";
import { users } from "@/db/schema";
import { eq } from "drizzle-orm";
import { currentUser, isMember } from "@/lib/session";
import { getRequest, getActiveMemberSearch, effectiveStatus, requestToSearch } from "@/lib/requests";
import { isOwnPublishedListing } from "@/lib/swap";
import { runSearch } from "@/lib/search";
import { formatRange, todayInBerlin } from "@/lib/dates";
import { formatRate } from "@/lib/pricing";
import { ListingCard, NearMissCard } from "@/components/listing-card";
import { RequestActions } from "@/components/request-actions";
import { RequestStatusBadge } from "@/components/request-status-badge";
import { PostKind } from "@/components/post-kind";
import { DetailFitNote } from "@/components/detail-fit-note";
import { bestPersonFit, personDetailFit, type DetailFit } from "@/lib/detail-fit";
import { criteriaForListing } from "@/lib/people-search";
import { getListingsByHost } from "@/lib/listings";
import { peopleCriteria } from "@/components/explore/people-results";

export const dynamic = "force-dynamic";
export const metadata = { title: "Your request · SimbaCasa" };

const ROOM_LABEL = {
  either: "A room or a whole flat",
  whole_flat: "A whole flat",
  shared: "A room in a shared flat",
} as const;

export default async function RequestPage({ params, searchParams }: {
  params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const id = Number((await params).id);
  const sp = await searchParams;
  const justPosted = sp.posted === "1";
  const fromPeople = typeof sp.fromPeople === "string" && sp.fromPeople.startsWith("/search/people?") ? sp.fromPeople : null;
  const viewer = await currentUser();
  if (!Number.isInteger(id) || viewer?.isBanned) notFound();
  requireSignedIn(viewer, `/requests/${id}`);
  const existing = viewer ? await getRequest(id) : null;
  const isOwner = existing !== null && existing.seekerId === viewer?.id;
  // Signed-in people see the whole search, as on Explore → People. It never shows who's looking.
  const showMemberDetails = true;
  const request = isOwner ? existing : await getActiveMemberSearch(id);
  if (!request) notFound();

  // How well they fit the filters you came from, or else one of your homes that's up.
  let fit: { fit: DetailFit; against: string } | null = null;
  if (!isOwner) {
    if (fromPeople) {
      const f = personDetailFit(request, peopleCriteria(Object.fromEntries(new URLSearchParams(fromPeople.slice("/search/people?".length)))));
      if (f) fit = { fit: f, against: "with your filters" };
    } else if (viewer) {
      const homes = (await getListingsByHost(viewer.id).catch(() => []))
        .filter((l) => l.status === "published" && !l.expired && l.blocks.length > 0);
      const best = bestPersonFit(request, homes, criteriaForListing);
      if (best) fit = { fit: best.fit, against: best.label };
    }
  }

  const [seeker] = isOwner || !canSeeNames(viewer) ? [] : await getDb().select({ name: users.name }).from(users)
    .where(eq(users.id, request.seekerId)).limit(1);
  const status = effectiveStatus(request);
  const nights = request.checkOut - request.checkIn;
  const results = isOwner && status === "open" ? await runSearch(requestToSearch(request)) : null;

  const swap = showMemberDetails && request.swapListingId !== null
    && await isOwnPublishedListing(request.swapListingId, request.seekerId);

  const needs = [
    request.datesFlexible && "Dates are flexible",
    request.withChildren && "With children",
    request.withPets && "With a pet",
    request.needsAnmeldung && "Needs Anmeldung",
    request.flintaOnly && "FLINTA only",
  ].filter((x): x is string => Boolean(x));

  return (
    <div className="mx-auto max-w-3xl px-5 py-8">
      <NavTab tab={isOwner ? "my-posts" : "explore"} />
      <div className="mb-2">
        <BackLink href={isOwner ? "/my-listings" : "/explore?tab=people"}>
          {isOwner ? "Back to My Posts" : "Back to People"}
        </BackLink>
      </div>
      {isOwner && justPosted && (
        <Moment title="Your search is up." className="mb-6 max-w-md">
          Your search is on Explore → People. Signed-in people see it; only approved members see your name, and verified members can get in touch. The homes that fit are below.
        </Moment>
      )}
      <section className="card p-5">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <PostKind kind="search" />
            <p className="mt-2 text-xs text-ink-muted">Looking for a home in {request.city}</p>
            <h1 className="mt-0.5 text-[1.5rem] font-semibold tracking-[-0.02em]">
              {formatRange(request.checkIn, request.checkOut)}
            </h1>
            <p className="mt-0.5 text-sm text-ink-soft">
              {nights} {nights === 1 ? "night" : "nights"} · {request.guests}{" "}
              {request.guests === 1 ? "person" : "people"} · {ROOM_LABEL[request.roomType]}
              {request.maxBudgetCents !== null && request.budgetPeriod !== null && (
                <> · up to {formatRate(request.maxBudgetCents, request.budgetPeriod, request.currency)}</>
              )}
            </p>
            {fit && <DetailFitNote fit={fit.fit} against={fit.against} />}
            {swap && (
              <p className="mt-2 text-sm font-medium text-petrol">
                Swap possible · {formatRange(request.checkIn, request.checkOut)}
              </p>
            )}
            {showMemberDetails && request.note && (
              <p className="display mt-3 text-[1.125rem] leading-snug whitespace-pre-wrap"><em>“{request.note}”</em></p>
            )}
            {showMemberDetails && request.areas.length > 0 && (
              <p className="mt-1 text-sm text-ink-soft">{request.areas.join(", ")}</p>
            )}
            {showMemberDetails && needs.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {needs.map((n) => (
                  <span key={n} className="badge bg-paper text-ink-soft border border-line">{n}</span>
                ))}
              </div>
            )}
          </div>
          <RequestStatusBadge status={status} />
        </div>
        {isOwner && (
          <div className="mt-4 pt-4 border-t border-line">
            <RequestActions id={request.id} status={status} datesPassed={request.checkOut <= todayInBerlin()} />
          </div>
        )}
      </section>

      {!isOwner && (
        <div className="mt-5">
          <ContactReveal listingId={request.id} searchName={seeker?.name?.trim() || "this member"}
            signedIn={Boolean(viewer)} member={viewer ? isMember(viewer) : false}
            onboardingAccepted={viewer ? hasAcceptedOnboarding(viewer) : false}
            idCheckStatus={viewer?.idCheckStatus ?? "none"} />
        </div>
      )}

      {results && <Matches results={results} />}
    </div>
  );
}

function Matches({ results }: { results: Awaited<ReturnType<typeof runSearch>> }) {
  const { exact, nearMisses, checkIn, checkOut } = results;
  return (
    <>
      <section className="mt-8">
        <h2 className="text-sm font-medium text-ink-soft">
          {exact.length === 0
            ? "No place fits your request exactly yet"
            : `${exact.length} ${exact.length === 1 ? "place fits" : "places fit"} your request`}
        </h2>
        <div className="mt-3 space-y-3">
          {exact.map((l) => (
            <ListingCard key={l.id} listing={l} checkIn={checkIn} checkOut={checkOut} />
          ))}
        </div>
      </section>

      {nearMisses.length > 0 && (
        <section className="mt-10">
          <h2 className="v3-title text-[1.75rem]">Not quite, but close.</h2>
          <p className="mt-1.5 text-sm text-ink-muted max-w-prose">
            These don&apos;t fit your request as posted. Hosts here are often
            flexible, so it&apos;s worth saying hello.
          </p>
          <div className="mt-3 space-y-3">
            {nearMisses.map((l) => (
              <NearMissCard key={l.id} listing={l} checkIn={checkIn} checkOut={checkOut} />
            ))}
          </div>
        </section>
      )}

      <p className="mt-10 text-sm text-ink-faint">
        Want to try other dates? <Link href="/" className="underline underline-offset-2">Search</Link>
      </p>
    </>
  );
}
