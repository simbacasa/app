import type { PostCategory } from "@/lib/post-category-colours";
import { swapListingIds } from "@/lib/swap";
import { activeCityArtwork } from "@/lib/city-artwork-jobs";
import { featuredGlobeDestinations, noticeGlobeDestinations } from "@/lib/noticeglobe-destinations";
import { citySurroundings, destinationLocations } from "@/lib/noticeglobe-scope";
import { destinationFor, destinationKey } from "@/lib/noticeglobe-destination-rules";
import { RefinedNoticeGlobe } from "@/components/noticeglobe/refined-noticeglobe";
import { Suspense } from "react";
import { NoticeGlobe } from "@/components/noticeglobe/noticeglobe";
import { noticeGlobeCityApplication, noticeGlobeApplicationAction, type NoticeGlobeApplicationAction } from "@/lib/noticeglobe-application";
import { boxAround } from "@/lib/geo";
import { type GlobeFilter } from "@/lib/noticeglobe";
import { ApplicationNotice } from "@/components/application-notice";
import { onboardingReady } from "@/lib/onboarding-progress";
import type { User } from "@/db/schema";
import { hostsForListings } from "@/lib/search";
import { LionSeal } from "@/components/v6/lion-seal";
import { WindowTitleBar } from "@/components/v6/window-title-bar";
import Link from "next/link";
import Image from "next/image";
import { recentHomes } from "@/lib/showcase";
import { canSeeNames } from "@/lib/access";
import { currentUser } from "@/lib/session";
import { findInviter } from "@/lib/invites";
import { HomeDoors } from "@/components/home-doors";
import { HomeRow } from "@/components/v6/home-row";
import { PersonRow } from "@/components/v6/person-row";
import { listMemberSearches } from "@/lib/requests";
import { HouseRulesTrigger } from "@/components/house-rules-dialog";
import { productionUrl, socialMetadata } from "@/lib/social-metadata";

export const dynamic = "force-dynamic";
export const metadata = {
  alternates: { canonical: productionUrl },
  openGraph: { ...socialMetadata.openGraph, url: productionUrl },
};

export default async function HomePage({ searchParams }: {
  searchParams: Promise<{ lang?: string; invite?: string; action?: string; homepage?: string; noticeboard?: string; globe?: string; globeCity?: string; globeArea?: string; globeCountry?: string; globeLat?: string; globeLng?: string; globeState?: string; globePalette?: string; globeMarker?: string; offerLayout?: string; imageCase?: string; postcardLighting?: string; postcardReview?: string }>;
}) {
  const { lang, invite, action, homepage, noticeboard: noticeboardPreview, globe, globeCity, globeArea, globeCountry, globeLat, globeLng, globeState, globePalette, globeMarker, offerLayout, imageCase, postcardLighting, postcardReview } = await searchParams;
  const noticeboardArtwork = process.env.NODE_ENV === "development" && noticeboardPreview === "outlined"
    ? "/landing/noticeboard-artwork.webp"
    : process.env.NODE_ENV === "development" && homepage
      ? noticeboardPreviews.get(homepage) ?? defaultNoticeboardArtwork
      : defaultNoticeboardArtwork;
  const locale = lang === "de" ? "de" : "en";
  const viewer = await currentUser().catch(() => null);
  const signedIn = viewer !== null && !viewer.isBanned;
  const admitted = signedIn && onboardingReady(viewer);
  const globeViewer = viewer;
  const application = admitted ? null : noticeGlobeApplicationAction(viewer, locale);
  const mayUseInvite = !admitted && !application && !viewer?.isBanned
    && (!viewer || viewer.memberStatus === "pending");
  const inviter = mayUseInvite && typeof invite === "string" ? await findInviter(invite).catch(() => null) : null;
  const invitation = inviter && invite && inviter.id !== viewer?.id
    ? noticeGlobeApplicationAction(viewer, locale, invite)
    : null;
  const welcomeAction = homepageWelcomeAction(viewer, locale, invitation ?? application);
  const showCommunity = !admitted && !viewer?.joinRequestedAt && viewer?.memberStatus !== "member"
    && viewer?.memberStatus !== "rejected" && !viewer?.isBanned;
  const finalGlobeReview = admitted && process.env.NODE_ENV === "development" && process.env.VERCEL_ENV !== "production" && globe === "final";


  return (
    <div className="landing-page" data-public-home={showCommunity ? "" : undefined}>
      <Front loggedOut={!viewer} admitted={admitted} welcomeAction={welcomeAction} showInvitation={showCommunity && !application && !invitation} action={action} locale={locale} />
      {globeViewer?.memberStatus === "rejected" && (
        <div className="landing-account-notice"><ApplicationNotice notice="rejected" locale={locale} /></div>
      )}
      {finalGlobeReview
        ? <section className="landing-noticeboard"><RefinedNoticeGlobe inHomepage searchParams={Promise.resolve({ lang, city: globeCity, state: globeState, globePalette, offerLayout, imageCase, marker: globeMarker })} /></section>
        : admitted && noticeboardPreview === "classic"
          ? <MemberNoticeboard artwork={noticeboardArtwork} viewer={viewer} locale={locale} />
          : <Suspense fallback={null}>
            <MemberNoticeGlobe viewer={globeViewer} invitation={invitation} inviteCode={invitation ? invite : undefined} locale={locale} city={globeCity} area={globeArea} country={globeCountry} lat={globeLat} lng={globeLng}
              mobileVerticalOffers={process.env.NODE_ENV === "development" && offerLayout === "vertical"}
              quietArtwork={process.env.NODE_ENV === "development" && (postcardReview === "balanced" || postcardReview === "quiet") ? (postcardReview === "quiet" ? true : "balanced") : "architecture"}
              postcardLighting={process.env.NODE_ENV === "development" && (postcardLighting === "day" || postcardLighting === "night" || postcardLighting === "morning" || postcardLighting === "evening") ? postcardLighting : undefined} />
          </Suspense>}
      {(showCommunity || admitted) && <Community locale={locale} />}
    </div>
  );
}

function homepageWelcomeAction(viewer: User | null, locale: "en" | "de", application: ReturnType<typeof noticeGlobeApplicationAction>) {
  const de = locale === "de";
  const href = application?.href ?? (de ? "/join?lang=de" : "/join");
  if (viewer?.isBanned || viewer?.memberStatus === "rejected") return null;
  if (!viewer) return { href, label: de ? "Teil der Community werden" : "Join the community" };
  if (application) return { href, label: application.label, note: application.message };
  return { href, label: de ? "Teil der Community werden" : "Join the community" };
}

function Front({ loggedOut, admitted, welcomeAction, showInvitation, action, locale }: {
  loggedOut: boolean; admitted: boolean; showInvitation: boolean; welcomeAction: ReturnType<typeof homepageWelcomeAction>;
  action?: string; locale: "en" | "de";
}) {
  const de = locale === "de";
  return (
    <section className="landing-hero" aria-labelledby="landing-title" lang={locale}>
      <picture className="landing-landscape" aria-hidden="true">
        <source media="(max-width: 639px)" srcSet="/landing/brushy-peak-mobile.webp" />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/landing/brushy-peak-wide.webp" alt="" fetchPriority="high" />
      </picture>
      <div className="landing-atmosphere-tints" aria-hidden="true" />

      <div className="landing-welcome">
        <WindowTitleBar label={de ? "Willkommen bei SimbaCasa" : "Welcome to SimbaCasa"} className="landing-welcome-title"
          icon={<Link href="/" aria-label="SimbaCasa home" className="inline-flex min-h-8 shrink-0 items-center focus-visible:outline-background">
            <LionSeal size={28} />
          </Link>} />

        <div className="landing-welcome-body">
          <div className="landing-intro">
            <h1 id="landing-title" className="v6-display text-petrol">
              <span>Feeling Home,</span>{" "}
              <span>Wherever You Are!</span>
            </h1>
            <div className="landing-welcome-copy">
              <p className="landing-welcome-subtitle">{de ? "Wir teilen Wohnraum." : "We share places to live."}</p>
              {showInvitation && <p className="landing-welcome-invitation">
                {de ? "Kennst du jemanden aus der Community? Bitte um " : <>
                  <span className="landing-invitation-question">Know someone in the pride?</span>{" "}Ask them to{" "}
                </>}
                <span className="landing-welcome-signature">
                  {de ? "eine Einladung." : "invite you."}
                  <Image src="/brand/mascot/lion-welcome-bow.svg" alt="" width={34} height={20} />
                </span>
              </p>}
              {welcomeAction?.note && !admitted && <p className="text-sm text-ink-muted">{welcomeAction.note}</p>}
            </div>
            {admitted ? <HomeDoors className="landing-actions" resume={action} locale={locale} /> : welcomeAction && (
              <div className="landing-community-actions">
                <Link href={welcomeAction.href} prefetch={false} className="btn btn-primary home-welcome-action !min-h-12">{welcomeAction.label}</Link>
              </div>
            )}
          </div>

          <figure className="landing-magazine-art">
            <Image src="/landing/homepage-cooking-door-free.webp"
              alt={de ? "Tuschezeichnung von vier Freunden, die zusammen kochen." : "Ink illustration of four friends cooking together."}
              width={1254} height={1254} sizes="(max-width: 540px) 82vw, (max-width: 760px) 448px, (max-width: 1050px) 41vw, 420px"
              loading="eager" />
          </figure>
        </div>
      </div>
    </section>
  );
}

function Community({ locale }: { locale: "en" | "de" }) {
  const de = locale === "de";
  return (
    <section id="principles" aria-labelledby="community-title" className="landing-community mx-auto max-w-6xl scroll-mt-6 px-5 py-7 text-center md:py-10">
      <h2 id="community-title" className="v6-display text-petrol text-[clamp(1.875rem,1.4rem+2vw,2.875rem)]">{de ? "Eine Welt, die wir teilen." : "A world we share."}</h2>
      <p className="landing-community-lead mx-auto mt-2 max-w-xl text-pretty text-ink-muted">
        {de ? "Eine Gemeinschaft, in der wir einander Türen öffnen." : "A community opening doors for each other."}
      </p>
      <ul className="mx-auto mt-5 grid w-fit gap-x-3 gap-y-[0.675rem] text-left sm:w-full sm:max-w-2xl sm:grid-cols-3 sm:text-center">
        {[
          [de ? "Von Zuhause zu Zuhause" : "Home to Home", de ? "Mehr als nur einen Raum teilen." : "Sharing more than just a space.", "/landing/principles/home-to-home-sage.webp"],
          [de ? "Von Mensch zu Mensch" : "People to People", de ? "Eine Gemeinschaft, die auf Vertrauen baut." : "A community built on trust.", "/landing/principles/people-to-people.webp"],
          [de ? "Fair und zugänglich" : "Fair & Accessible", de ? "Bezahlbarer Wohnraum in Reichweite." : "Living spaces within reach.", "/landing/principles/fair-and-accessible.webp"],
        ].map(([title, detail, icon], index) => (
          <li key={title} className="flex items-center gap-2.5 sm:flex-col sm:gap-[0.5625rem]">
            <Image src={icon} width={88} height={88} alt="" className={`size-[68px] shrink-0 object-contain sm:size-[88px] ${index === 0 ? "origin-center scale-[1.18] sm:origin-bottom" : ""}`} />
            <div><h3 className="landing-community-principle v6-h2 text-petrol">{title}</h3><p className="landing-community-detail mt-0.5 text-ink-muted">{detail}</p></div>
          </li>
        ))}
      </ul>
      <div className="mt-2.5 flex flex-wrap items-center justify-center gap-x-6 gap-y-3">
        <HouseRulesTrigger label={de ? "Unsere Hausregeln" : "Our House Rules"} />
      </div>
    </section>
  );
}

/** Real, published homes only, with the same area labels as Explore. */
const defaultNoticeboardArtwork = "/landing/noticeboard-artwork-outlined-compact.webp";
const noticeboardPreviews = new Map([
  ["refined", "/landing/noticeboard-artwork-cinematic.webp"],
  ["final", "/landing/noticeboard-artwork-cinematic-compact.webp"],
  ["cinematic-noticeboard", "/landing/noticeboard-artwork-version-c.webp"],
]);

// The homepage dispatches these queries only after a valid, non-banned session.
async function MemberNoticeboard({ artwork, viewer, locale }: {
  artwork: string;
  viewer: User | null;
  locale: "en" | "de";
}) {
  const [homes, people] = await Promise.all([
    recentHomes(3),
    listMemberSearches({ location: "", limit: 3 }).catch(() => null),
  ]);
  const hosts = canSeeNames(viewer)
    ? await hostsForListings(homes.map(home => home.id)).catch(() => new Map())
    : new Map();

  return <Noticeboard artwork={artwork} homes={homes} people={people} viewer={viewer} hosts={hosts} locale={locale} />;
}

async function MemberNoticeGlobe({ viewer, invitation, inviteCode, locale, city, area, country, lat, lng, postcardLighting, quietArtwork, mobileVerticalOffers }: {
  viewer: User | null; invitation: NoticeGlobeApplicationAction | null; inviteCode?: string; locale: "en" | "de"; city?: string; area?: string; country?: string; lat?: string; lng?: string; postcardLighting?: "day" | "night" | "morning" | "evening"; quietArtwork?: boolean | "balanced" | "architecture"; mobileVerticalOffers?: boolean;
}) {
  const restricted = !viewer || !onboardingReady(viewer);
  const de = locale === "de";
  const activeDestinations = restricted ? [] : await noticeGlobeDestinations().catch(() => null);
  const cities = featuredGlobeDestinations(activeDestinations ?? [], restricted);
  const latitude = lat ? Number(lat) : NaN;
  const longitude = lng ? Number(lng) : NaN;
  const coordinates = Math.abs(latitude) <= 90 && Math.abs(longitude) <= 180 ? { lat: latitude, lng: longitude } : undefined;
  const location = city && city.length <= 80 && country && /^[A-Z]{2}$/.test(country)
    ? { name: city, country, ...coordinates }
    : null;
  const knownLocation = (place: { name: string; country: string; lat: number; lng: number }) => location
    && destinationKey(place) === destinationKey(location)
    && (!coordinates || Math.hypot(place.lat - coordinates.lat,
      (((place.lng - coordinates.lng + 540) % 360) - 180) * Math.cos(place.lat * Math.PI / 180)) <= .36);
  const selected = cities.findIndex(place => knownLocation(place) || place.locations.some(knownLocation));
  const canonical = cities[selected];
  const selectedScope = canonical && citySurroundings(canonical) && (area === "city" || area === "surroundings") ? area : undefined;
  const names = canonical?.locations.length
    ? destinationLocations(canonical, selectedScope).flatMap(place => place.names)
    : location ? [location.name] : [];
  const sameNamedPlace = location && cities.some(place => [place, ...place.locations].some(candidate =>
    destinationKey(candidate) === destinationKey(location)));
  const cards = location && !restricted && (!sameNamedPlace || canonical) ? await (async () => {
    const limit = 12;
    const [homes, people] = await Promise.all([
      recentHomes(limit, undefined, false, { name: location.name, names, country: location.country, requireAvailableData: true }),
      listMemberSearches({ location: "", names, country: location.country, limit }),
    ]);
    const hosts = !restricted && canSeeNames(viewer)
      ? await hostsForListings(homes.map(home => home.id)).catch(() => new Map())
      : new Map();
    const swapIds = canSeeNames(viewer) ? await swapListingIds(homes.map(home => home.id)).catch(() => new Set<number>()) : new Set<number>();
    const detailHref = (path: string) => {
      const localized = de ? `${path}?lang=de` : path;
      return localized;
    };
    return {
      home: homes.map(home => {
        const path = `/listing/${home.id}`;
        const host = hosts.get(home.id) ?? null;
        return <HomeRow key={home.id} home={viewer ? home : { ...home, coverPhotoKey: null, photoKeys: [] }}
          locale={locale} discovery previewOnly={restricted} homepageHost={host} swap={swapIds.has(home.id)}
          profileHref={host ? detailHref(`/members/${encodeURIComponent(host.id)}`) : undefined} href={detailHref(path)} />;
      }),
      search: people.map(({ request, member }) => {
        const path = `/requests/${request.id}`;
        return <PersonRow key={request.id} request={request} member={member} viewer={restricted ? null : viewer}
          locale={locale} discovery previewOnly={restricted} homepage
          href={detailHref(path)} />;
      }),
    };
  })().catch(() => null) : null;

  const destination = canonical ? {
    name: canonical.name, country: canonical.country, label: canonical.label,
    lat: canonical.lat, lng: canonical.lng, bbox: canonical.bbox,
  } : (location && coordinates
    ? { name: location.name, country: location.country, label: location.name, ...coordinates,
        bbox: boxAround(coordinates.lat, coordinates.lng) }
    : undefined);
  const panoramaPlace = destination && (canonical ? destination : destinationFor(destination, new Map()));
  const artworkUrl = panoramaPlace ? await activeCityArtwork(panoramaPlace) : undefined;

  const activity = restricted ? {
    application: noticeGlobeCityApplication(viewer, locale, invitation),
    submittedAt: viewer?.memberStatus === "pending" ? viewer.joinRequestedAt?.getTime() : undefined,
  } : undefined;
  return <section className="landing-noticeboard">
    <NoticeGlobe de={locale === "de"} live={{
      cities: cities.map(({ latestHomeAt: _homeAt, latestSearchAt: _searchAt, homes, searches, canonicalCentre: _centre, ...place }) =>
        ({ ...place, homes: homes > 0, searches: searches > 0 })),
      selected: selected < 0 ? null : selected,
      loaded: destination ?? location, destination, cards, activity, restricted, inviteCode, artworkUrl, panoramaPlace, postcardLighting, quietArtwork, mobileVerticalOffers,
      area: selectedScope, unavailable: activeDestinations === null,
    }} />

  </section>;
}

function Noticeboard({ artwork, homes, people, viewer, hosts, locale }: {
  artwork: string;
  homes: Awaited<ReturnType<typeof recentHomes>>;
  people: Awaited<ReturnType<typeof listMemberSearches>> | null;
  viewer: User | null;
  hosts: Awaited<ReturnType<typeof hostsForListings>>;
  locale: "en" | "de";
}) {
  return (
    <section aria-labelledby="noticeboard-title" className="landing-noticeboard">
      <div className="mx-auto max-w-6xl px-5 py-5 lg:px-6 lg:py-6">
        <h2 id="noticeboard-title" className="mb-3 lg:mb-5">
          <span className="sr-only">The Noticeboard</span>
          <Image src={artwork} alt="" width={760} height={125} unoptimized
            className="block h-auto w-[min(100%,20rem)] [image-rendering:pixelated] sm:w-[min(100%,380px)]" />
        </h2>
        <NoticeboardCards homes={homes} people={people} viewer={viewer} hosts={hosts} locale={locale} />
      </div>
    </section>
  );
}

function NoticeboardCards({ homes, people, viewer, hosts, locale, type = "all", location }: {
  homes: Awaited<ReturnType<typeof recentHomes>>;
  people: Awaited<ReturnType<typeof listMemberSearches>> | null;
  viewer: User | null;
  hosts: Awaited<ReturnType<typeof hostsForListings>>;
  locale: "en" | "de";
  type?: GlobeFilter;
  location?: { name: string; country: string };
}) {
  const de = locale === "de";
  function explore(tab: "homes" | "people") {
    const params = new URLSearchParams();
    if (tab === "people") params.set("tab", tab);
    if (de) params.set("lang", "de");
    if (location) {
      params.set("boardCity", location.name);
      params.set("boardCountry", location.country);
    }
    return params.size ? `/explore?${params}` : "/explore";
  }
  return <div>
        {type !== "search" && <NoticeboardSection kind="offer" id="board" title={de ? "Neue Wohnungsangebote." : "Recent home offers."}
          browse={de ? "Alle Angebote ansehen ›" : "See all homes ›"}
          href={explore("homes")}
          empty={homes.length === 0 && (de ? "Noch keine aktuellen Wohnungsangebote." : "No recent home offers yet.")}>
          {homes.map(home => <li key={home.id} className={noticeboardCardSlot}><HomeRow home={home} locale={locale} homepageHost={hosts.get(home.id) ?? null} /></li>)}
        </NoticeboardSection>}
        {type !== "home" && <NoticeboardSection kind="search" id="board-people" title={de ? "Neue Wohnungsgesuche." : "Recent home searches."}
          browse={de ? "Alle Gesuche ansehen ›" : "See all searches ›"}
          href={explore("people")}
          empty={!people?.length && (de ? "Noch keine aktuellen Wohnungsgesuche." : "No recent home searches yet.")}>
          {people?.map(({ request, member }) => <li key={request.id} className={noticeboardCardSlot}><PersonRow request={request} member={member} viewer={viewer} locale={locale} homepage /></li>)}
        </NoticeboardSection>}
  </div>;
}

const noticeboardCardSlot = "flex min-w-0 shrink-0 basis-[88%] snap-start sm:basis-auto";

function NoticeboardSection({ kind, id, title, browse, href, empty, children }: {
  kind: PostCategory;
  id: string; title: string; browse: string; href: string; empty: string | false; children: React.ReactNode;
}) {
  return (
    <section aria-labelledby={id} className="mt-4 first:mt-0 lg:mt-5">
      <div className="flex flex-wrap items-center justify-between gap-x-4">
        <h3 id={id} className="v6-h2">{title}</h3>
        <Link href={href} data-post-accent={kind} className="v6-link post-category-link retro inline-flex min-h-11 items-center text-lg">{browse}</Link>
      </div>
      {empty ? <p className="mt-2 text-sm text-ink-muted">{empty}</p> : (
        <ul className="noticeboard-grid flex snap-x snap-mandatory items-stretch gap-3 overflow-x-auto px-1 pb-1 pt-3 max-sm:-mx-1 sm:grid sm:grid-cols-3 sm:gap-4 sm:overflow-visible lg:gap-8">
          {children}
        </ul>
      )}
    </section>
  );
}
