import { and, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { housingRequests, listings } from "@/db/schema";
import Link from "next/link";
import { canSeeNames, requireSignedIn } from "@/lib/access";
import { Suspense } from "react";
import { currentUser } from "@/lib/session";
import { BackLink } from "@/components/v6/back-link";
import { HomeRow } from "@/components/v6/home-row";
import { PersonRow } from "@/components/v6/person-row";
import { FitMeter } from "@/components/listing-card";
import { LocationFilter } from "@/components/explore/location-filter";
import { Moment } from "@/components/v6/moment";
import { WindowTitleBar } from "@/components/v6/window-title-bar";
import { DetailedSearch } from "@/components/explore/detailed-search";
import { HomesResults } from "@/components/explore/homes-results";
import { PeopleResults } from "@/components/explore/people-results";
import { exploreHomes, type ExploreHome } from "@/lib/explore";
import { inPicked, locationOptions, readPicked } from "@/lib/explore-locations";
import { getRequestsBySeeker, isActiveRequest, listMemberSearches } from "@/lib/requests";
import { getListingsByHost } from "@/lib/listings";
import { bestHomeFit, bestPersonFit } from "@/lib/detail-fit";
import { criteriaForListing } from "@/lib/people-search";
import { prefillGateHref } from "@/lib/member-gate";
import { postFormHref, searchPostHref } from "@/lib/post-prefill";

export const metadata = { title: "Explore · SimbaCasa" };
export const dynamic = "force-dynamic";

const PAGE = 12;
type Raw = Record<string, string | string[] | undefined>;

/**
 * Explore is browsing, not searching: what members have posted, newest
 * first, homes or people looking, narrowed only by where. Searching with
 * dates and budget stays one tap away. Needs a Telegram sign-in; names and
 * contact are for members (src/lib/access.ts).
 */
export default async function ExplorePage({ searchParams }: { searchParams: Promise<Raw> }) {
  const raw = await searchParams;
  const tab: "homes" | "people" = raw.tab === "people" ? "people" : "homes";
  const shown = Math.min(240, Math.max(PAGE, Number(raw.n) || PAGE));
  const byFit = raw.sort === "fit"; // ?sort=newest|fit, newest by default
  const viewer = await currentUser().catch(() => null);
  requireSignedIn(viewer, tab === "people" ? "/explore?tab=people" : "/explore");
  const names = canSeeNames(viewer);
  let launchPost = false;
  if (viewer && typeof raw.posted === "string" && /^\d+$/.test(raw.posted)) {
    const id = Number(raw.posted);
    if (Number.isSafeInteger(id) && id <= 2_147_483_647) {
      const [post] = tab === "people"
        ? await getDb().select({ free: listings.launchEntitled }).from(listings)
          .where(and(eq(listings.id, id), eq(listings.hostId, viewer.id)))
        : await getDb().select({ free: housingRequests.launchEntitled }).from(housingRequests)
          .where(and(eq(housingRequests.id, id), eq(housingRequests.seekerId, viewer.id)));
      launchPost = post?.free ?? false;
    }
  }

  const [homes, searches] = await Promise.all([
    exploreHomes().catch(() => [] as ExploreHome[]),
    listMemberSearches().catch(() => []),
  ]);
  // Names are for approved members; everything else for anyone signed in.
  const canSeePeople = names;
  const people = searches.filter(({ request }) => request.seekerId !== viewer?.id)
    .sort((a, b) => b.request.createdAt - a.request.createdAt || b.request.id - a.request.id);
  const places = tab === "homes" ? homes : people.map(({ request: r }) => r);
  const picked = readPicked(raw, places);
  const options = locationOptions(places, picked);

  // The fit meter: with your own search post (homes) or your own home that's up (people).
  // A Newest / Best fit switch for members with a post to compare with.
  let hasOwn = false;
  let cards: { key: number; fit: number | null; label: string | null; node: React.ReactNode }[];
  if (tab === "homes") {
    const own = viewer ? (await getRequestsBySeeker(viewer.id).catch(() => [])).filter(isActiveRequest) : [];
    hasOwn = own.length > 0;
    cards = homes.filter((h) => inPicked(h, picked)).map((h) => {
      // Your best-fitting search post here; no meter for another city or nowhere near.
      const best = bestHomeFit(h, own);
      return { key: h.id, fit: best?.fit.percent ?? null, label: best?.label ?? null, node: <HomeRow home={h} /> };
    });
  } else {
    const offers = viewer
      ? (await getListingsByHost(viewer.id).catch(() => [])).filter((l) => l.status === "published" && !l.expired && l.blocks.length > 0)
      : [];
    hasOwn = offers.length > 0;
    cards = people.filter(({ request }) => inPicked(request, picked)).map(({ request, member }) => {
      const best = bestPersonFit(request, offers, criteriaForListing);
      return { key: request.id, fit: best?.fit.percent ?? null, label: best?.label ?? null, node: <PersonRow request={request} member={canSeePeople ? member : undefined} /> };
    });
  }
  if (byFit && hasOwn) cards = cards.map((c, i) => [c, i] as const).sort((a, b) => (b[0].fit ?? -1) - (a[0].fit ?? -1) || a[1] - b[1]).map(([c]) => c);

  const href = (change: Record<string, string | null>) => {
    const next = new URLSearchParams();
    for (const [k, v] of Object.entries({ tab, continent: picked.continent, country: picked.country, city: picked.city, sort: byFit ? "fit" : null, ...change })) {
      if (v) next.set(k, v);
    }
    if (next.get("tab") === "homes") next.delete("tab");
    const q = next.toString();
    return q ? `/explore?${q}` : "/explore";
  };

  // With a search (or your own post to compare with): the ranked results.
  const results = tab === "homes"
    ? (raw.checkIn || raw.checkOut || byFit || raw.mine ? await HomesResults({ raw }) : null)
    : await PeopleResults({ raw });

  // The place picked, to start a post there.
  const placePrefill: Record<string, string> = picked.city && picked.country
    ? { place: picked.city, city: picked.city, country: picked.country } : {};

  const sortSwitch = (fit: boolean) => (
    <div role="group" aria-label="Order" className="retro-switch">
      {([["newest", "Newest"], ["fit", tab === "homes" ? "Best fit with your search" : "Best fit with your home"]] as const).map(([v, label]) => (
        <Link key={v} href={v === "newest" ? href({ sort: "newest" }) : href({ sort: "fit" })} scroll={false}
              aria-current={(v === "fit") === fit ? "true" : undefined} className="retro-key">
          {label}
        </Link>
      ))}
    </div>
  );

  return (
    <div className="mx-auto max-w-6xl px-5 pt-4 pb-10 lg:px-6 lg:pt-10">
      <div className="mb-2"><BackLink href="/" /></div>
      <h1 className="v6-h1 mt-2">Explore.</h1>
      <p className="mt-2 max-w-md text-[0.9375rem] text-ink-muted">
        What members have posted lately.
      </p>

      {/* Just posted: say so, then the ranked list does the rest. */}
      {typeof raw.posted === "string" && /^\d+$/.test(raw.posted) && viewer && (
        <Moment title={tab === "people" ? "Your home is up." : "Your search is up."} className="mt-5 max-w-xl">
          {tab === "people"
            ? "Here's who's looking, best fit with your home first. Only members can get in touch."
            : "Here are the homes, best fit with your search first. Hosts can find your search too."}{" "}
          <Link href={tab === "people" ? `/listing/${raw.posted}` : `/requests/${raw.posted}`} className="v6-link">
            {tab === "people" ? "See your post" : "See your search"}
          </Link>
          {launchPost && <p className="mt-3">
            This post can stay live through its dates. If you’d like to support SimbaCasa,{" "}
            <Link href="/membership" className="v6-link">explore membership</Link>.
          </p>}
        </Moment>
      )}

      {/* Two retro tabs; the place stays when switching. */}
      <nav aria-label="What to explore" className="retro-tabs mt-6">
        {(["homes", "people"] as const).map((t) => (
          <Link key={t} href={href({ tab: t, sort: null })} aria-current={tab === t ? "page" : undefined} scroll={false}
                className="retro-tab">
            {t === "homes" ? "Homes" : "People looking"}
          </Link>
        ))}
      </nav>

      {results ? (
        <>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
            {sortSwitch(true)}
            {tab === "people" && <Link href="/new" className="v6-link inline-flex min-h-11 items-center text-sm">Post your home ›</Link>}
          </div>
          {results}
        </>
      ) : (
      <>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
        <Suspense fallback={<div className="h-11" />}>
          <LocationFilter picked={picked} {...options} />
        </Suspense>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          {sortSwitch(byFit)}
          {/* People: browsing is enough here; the host filters live on Who's looking. */}
          {tab === "homes" && <DetailedSearch tab="homes" />}
        </div>
      </div>

      {/* Best fit, but nothing of yours to compare with: say so, and offer the post. */}
      {byFit && !hasOwn && (
        <div role="status" className="mt-5 max-w-2xl border-2 border-petrol bg-[#FFFCF6] shadow-[4px_4px_0_var(--color-line-strong)]">
          <WindowTitleBar label={tab === "homes" ? "No search post yet" : "No home up yet"} />
          <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 px-5 py-4">
            <p className="max-w-md text-[0.9375rem] text-ink">
              {tab === "homes"
                ? "Best fit needs a search from you. Post your search and we'll rank homes by how well they fit."
                : "Best fit needs your home. Post it and we'll rank people by how well they fit."}
            </p>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
              <Link className="btn btn-primary" href={tab === "homes"
                ? (viewer ? searchPostHref(placePrefill) : prefillGateHref("search", placePrefill))
                : (viewer ? postFormHref(placePrefill) : prefillGateHref("share", placePrefill))}>
                {tab === "homes" ? "Post a search" : "Post your home"}
              </Link>
              <DetailedSearch tab={tab} quiet label={tab === "homes" ? "Or add dates and budget" : "Or add your dates and price"} />
            </div>
          </div>
          <p className="border-t border-line px-5 py-2 text-sm text-ink-muted">Meanwhile, here&apos;s everything, newest first.</p>
        </div>
      )}

      {cards.length > 0 ? (
        <>
          <p className="mt-4 text-sm text-ink-muted">
            {cards.length} {tab === "homes" ? (cards.length === 1 ? "home" : "homes") : (cards.length === 1 ? "person looking" : "people looking")}
            {byFit && hasOwn ? ", best fit first" : ", newest first"}
          </p>
          <div className="mt-1 grid divide-y divide-[#E8E1D6] md:grid-cols-3 md:gap-x-8 md:divide-y-0">
            {cards.slice(0, shown).map((c) => (
              <div key={c.key} className={c.fit !== null ? "pt-5" : undefined}>
                {c.fit !== null && <FitMeter percent={c.fit} />}
                {c.label && <p className="mt-1 truncate text-xs text-ink-muted">{c.label}</p>}
                <div className={c.fit !== null ? "-mt-3" : undefined}>{c.node}</div>
              </div>
            ))}
          </div>
          {cards.length > shown && (
            <div className="mt-6 text-center">
              <Link href={`${href({})}${href({}).includes("?") ? "&" : "?"}n=${shown + PAGE}`} scroll={false} className="btn btn-secondary">
                Show more
              </Link>
            </div>
          )}
        </>
      ) : (
        <div className="mt-8 max-w-xl border-2 border-petrol bg-[#FFFCF6] shadow-[4px_4px_0_var(--color-line-strong)]">
          <WindowTitleBar label="Empty here" />
          <div className="px-5 py-4">
          <p className="text-[1.0625rem] font-medium">
            {tab === "homes" ? "No homes up here yet." : "Nobody's looking here right now."}
          </p>
          <p className="mt-1.5 text-[0.9375rem] text-ink-muted">
            {tab === "homes" ? "Try another place, or post a search so hosts can find you." : "Try another place, or post your home so people find it."}
          </p>
          <Link href={tab === "homes" ? "/requests/new" : "/new"} className="v6-link mt-2 inline-flex min-h-11 items-center">
            {tab === "homes" ? "Post a home search" : "Share your home"}
          </Link>
          </div>
        </div>
      )}
      </>
      )}
    </div>
  );
}
