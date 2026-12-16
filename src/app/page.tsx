import { NOTICEGLOBE_PREVIEW_LIMIT, noticeGlobePreviewIds } from "@/lib/noticeglobe-preview-policy";
import { previewPhotoGrant } from "@/lib/noticeglobe-preview-photo";
import { isListingPhotoKey, photoUrl } from "@/lib/photos";
import { RefinedNoticeGlobe } from "@/components/noticeglobe/refined-noticeglobe";
import { Suspense } from "react";
import { NoticeGlobe } from "@/components/noticeglobe/noticeglobe";
import { boxAround } from "@/lib/geo";
import { noticeGlobeCities, type GlobeFilter } from "@/lib/noticeglobe";
import { ApplicationNotice } from "@/components/application-notice";
import { marketplaceApplicationStep, onboardingReady } from "@/lib/onboarding-progress";
import type { User } from "@/db/schema";
import { hostsForListings } from "@/lib/search";
import { LionSeal } from "@/components/v6/lion-seal";
import { WindowTitleBar } from "@/components/v6/window-title-bar";
import Link from "next/link";
import Image from "next/image";
import { recentHomes } from "@/lib/showcase";
import { canSeeNames } from "@/lib/access";
import { currentUser } from "@/lib/session";
import { TelegramEntry } from "@/components/telegram-entry";
import { HomeDoors } from "@/components/home-doors";
import { SAMPLES } from "@/components/v3/kit";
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
  searchParams: Promise<{ lang?: string; action?: string; homepage?: string; noticeboard?: string; globe?: string; globeCity?: string; globeCountry?: string; globeLat?: string; globeLng?: string; globeState?: string; globePalette?: string; globeMarker?: string; offerLayout?: string; imageCase?: string }>;
}) {
  const { lang, action, homepage, noticeboard: noticeboardPreview, globe, globeCity, globeCountry, globeLat, globeLng, globeState, globePalette, globeMarker, offerLayout, imageCase } = await searchParams;
  const previousLayout = process.env.NODE_ENV === "development" && (homepage === "refined" || homepage === "final");
  const noticeboardArtwork = process.env.NODE_ENV === "development" && noticeboardPreview === "outlined"
    ? "/landing/noticeboard-artwork.webp"
    : process.env.NODE_ENV === "development" && homepage
      ? noticeboardPreviews.get(homepage) ?? defaultNoticeboardArtwork
      : defaultNoticeboardArtwork;
  const locale = lang === "de" ? "de" : "en";
  const viewer = await currentUser().catch(() => null);
  const signedIn = viewer !== null && !viewer.isBanned;
  const admitted = signedIn && onboardingReady(viewer);
  const globeViewer = signedIn ? viewer : null;
  const finalGlobeReview = admitted && process.env.NODE_ENV === "development" && process.env.VERCEL_ENV !== "production" && globe === "final";


  return (
    <div className="landing-page">
      <Front signedIn={signedIn} restricted={signedIn && !admitted} action={action} locale={locale} compositionPreview={!previousLayout} />
      {globeViewer?.memberStatus === "rejected" && (
        <div className="landing-account-notice"><ApplicationNotice notice="rejected" locale={locale} /></div>
      )}
      {finalGlobeReview
        ? <section className="landing-noticeboard"><RefinedNoticeGlobe inHomepage searchParams={Promise.resolve({ lang, city: globeCity, state: globeState, globePalette, offerLayout, imageCase, marker: globeMarker })} /></section>
        : admitted && noticeboardPreview === "classic"
          ? <MemberNoticeboard artwork={noticeboardArtwork} viewer={viewer} locale={locale} />
          : <Suspense fallback={null}>
            <MemberNoticeGlobe viewer={globeViewer} locale={locale} city={globeCity} country={globeCountry} lat={globeLat} lng={globeLng} />
          </Suspense>}
      {!signedIn && <Community locale={locale} visitor={!viewer} />}
    </div>
  );
}

function Front({ signedIn, restricted, action, compositionPreview, locale }: {
  signedIn: boolean; restricted: boolean; action?: string; compositionPreview: boolean; locale: "en" | "de";
}) {
  return (
    <section className="landing-hero" aria-labelledby="landing-title">
      <picture className="landing-landscape" aria-hidden="true">
        <source media="(max-width: 639px)" srcSet="/landing/brushy-peak-mobile.webp" />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/landing/brushy-peak-wide.webp" alt="" fetchPriority="high" />
      </picture>
      <div className="landing-atmosphere-tints" aria-hidden="true">
        <span data-sky="morning" /><span data-sky="evening" /><span data-sky="night" />
      </div>

      <div className={`landing-welcome ${compositionPreview ? signedIn ? "-top-2 sm:-top-5" : "-top-2 sm:-top-4" : ""}`}>
        <WindowTitleBar label="Welcome to SimbaCasa" className="landing-welcome-title"
          icon={<Link href="/" aria-label="SimbaCasa home" className="inline-flex min-h-8 shrink-0 items-center focus-visible:outline-background">
            <LionSeal size={28} />
          </Link>} />

        <div className="landing-welcome-body">
          <div className="landing-intro">
            <h1 id="landing-title" className="v6-display text-petrol">
              <span>Feeling Home,</span>{" "}
              <span>Wherever You Are!</span>
            </h1>
            <HomeDoors restricted={restricted} className="landing-actions" resume={action} locale={locale}
              shareAuth={signedIn ? undefined : (
                <TelegramEntry embedded next="/join?next=%2Fnew" errorReturn="/sign-in?next=%2Fnew" failed={false} />
              )} />
          </div>

          <figure className="landing-polaroid">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={SAMPLES.dinner.src} alt={SAMPLES.dinner.alt} />
          </figure>
        </div>
      </div>
    </section>
  );
}

function Community({ locale, visitor }: { locale: "en" | "de"; visitor: boolean }) {
  const de = locale === "de";
  return (
    <section id="principles" aria-labelledby="community-title" className="landing-community mx-auto max-w-6xl scroll-mt-6 px-5 py-7 text-center md:py-10">
      <h2 id="community-title" className="v6-display text-petrol text-[clamp(1.875rem,1.4rem+2vw,2.875rem)]">{de ? "Eine Welt, die wir teilen." : "A world we share."}</h2>
      <p className="mx-auto mt-2 max-w-xl text-pretty text-ink-muted">
        {de ? "Eine Gemeinschaft, in der wir einander Türen öffnen." : "A curated community opening doors for each other."}
      </p>
      <ul className="mx-auto mt-5 grid w-fit gap-2 text-left sm:w-full sm:max-w-2xl sm:grid-cols-3 sm:text-center">
        {[
          [de ? "Von Zuhause zu Zuhause" : "Home to Home", de ? "Mehr als nur einen Raum teilen." : "Sharing more than just a space.", "/landing/welcome-house.png"],
          [de ? "Von Mensch zu Mensch" : "People to People", de ? "Eine Gemeinschaft, die auf Vertrauen baut." : "A community built on trust.", "/landing/community-together.png"],
          [de ? "Fair und zugänglich" : "Fair & Accessible", de ? "Bezahlbarer Wohnraum in Reichweite." : "Living spaces within reach.", "/landing/community-key.png"],
        ].map(([title, detail, icon]) => (
          <li key={title} className="flex items-center gap-2 sm:flex-col">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={icon} width={28} height={28} alt="" className="shrink-0 [image-rendering:pixelated]" />
            <div><h3 className="v6-h2 text-lg text-petrol">{title}</h3><p className="mt-0.5 text-sm text-ink-muted">{detail}</p></div>
          </li>
        ))}
      </ul>
      <div className={`flex flex-wrap items-center justify-center gap-x-6 gap-y-3 ${visitor ? "mt-8" : "mt-3"}`}>
        {visitor && <Link href={de ? "/join?lang=de" : "/join"} className="btn btn-primary min-h-11">{de ? "Mitglied werden" : "Join the community"}</Link>}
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

async function MemberNoticeGlobe({ viewer, locale, city, country, lat, lng }: {
  viewer: User | null; locale: "en" | "de"; city?: string; country?: string; lat?: string; lng?: string;
}) {
  const restricted = !viewer || !onboardingReady(viewer);
  const de = locale === "de";
  const cities = await noticeGlobeCities().catch(() => null);
  const requested = Boolean(city && country);
  const localBerlin = !requested ? cities?.find(place => place.name.toLowerCase() === "berlin" && place.country === "DE"
    && (place.homes || place.searches)) : undefined;
  const newest = (place: NonNullable<typeof cities>[number]) =>
    Math.max(place.latestHomeAt ?? -Infinity, place.latestSearchAt ?? -Infinity);
  const defaultCity = requested ? undefined : localBerlin ?? cities?.filter(place => place.homes || place.searches)
    .reduce<NonNullable<typeof cities>[number] | undefined>((latest, place) =>
      !latest || newest(place) > newest(latest) ? place : latest, undefined);
  const selected = cities?.findIndex(place => requested
    ? place.name.toLowerCase() === city?.toLowerCase() && place.country === country
    : place === defaultCity) ?? -1;
  const latitude = lat ? Number(lat) : NaN;
  const longitude = lng ? Number(lng) : NaN;
  const coordinates = Math.abs(latitude) <= 90 && Math.abs(longitude) <= 180 ? { lat: latitude, lng: longitude } : undefined;
  const location = city && city.length <= 80 && country && /^[A-Z]{2}$/.test(country)
    ? { name: city, country, ...coordinates }
    : defaultCity ? { name: defaultCity.name, country: defaultCity.country, lat: defaultCity.lat, lng: defaultCity.lng } : null;
  const canonical = cities?.[selected];
  const distinctCity = Boolean(canonical && coordinates && Math.hypot(
    canonical.lat - coordinates.lat,
    ((((canonical.lng - coordinates.lng) + 540) % 360) - 180) * Math.cos(canonical.lat * Math.PI / 180),
  ) > .36);
  const cards = location ? distinctCity ? { home: [], search: [] } : await (async () => {
    const limit = restricted ? NOTICEGLOBE_PREVIEW_LIMIT : 12;
    const [foundHomes, foundPeople] = await Promise.all([
      recentHomes(limit, undefined, false, { ...location, requireAvailableData: true }),
      listMemberSearches({ location: `city:${location.name}`, country: location.country, limit }),
    ]);
    const previews = [
      ...foundHomes.map(post => ({ kind: "home" as const, id: post.id, at: post.createdAt })),
      ...foundPeople.map(({ request }) => ({ kind: "search" as const, id: request.id, at: request.createdAt })),
    ];
    const allowed = restricted ? noticeGlobePreviewIds(previews) : null;
    const homes = foundHomes.filter(post => !allowed || allowed.has(`home:${post.id}`));
    const people = foundPeople.filter(({ request }) => !allowed || allowed.has(`search:${request.id}`));
    const hosts = !restricted && canSeeNames(viewer)
      ? await hostsForListings(homes.map(home => home.id)).catch(() => new Map())
      : new Map();
    const detailHref = (path: string) => {
      const localized = de ? `${path}?lang=de` : path;
      return localized;
    };
    return {
      home: homes.map(home => {
        const path = `/listing/${home.id}`;
        const host = hosts.get(home.id) ?? null;
        const cover = home.coverPhotoKey;
        const previewPhoto = restricted && viewer && isListingPhotoKey(cover)
          ? `${photoUrl(cover)}?preview=${previewPhotoGrant(viewer.id, cover)}` : undefined;
        return <HomeRow key={home.id} home={viewer ? home : { ...home, coverPhotoKey: null, photoKeys: [] }} previewPhoto={previewPhoto} locale={locale} discovery previewOnly={restricted} homepageHost={host} href={detailHref(path)} />;
      }),
      search: people.map(({ request, member }) => {
        const path = `/requests/${request.id}`;
        return <PersonRow key={request.id} request={request} member={member} viewer={restricted ? null : viewer}
          locale={locale} discovery previewOnly={restricted} homepage href={detailHref(path)} />;
      }),
    };
  })().catch(() => null) : null;

  const destination = location && coordinates
    ? { name: location.name, country: location.country, label: location.name, ...coordinates,
        bbox: boxAround(coordinates.lat, coordinates.lng) }
    : undefined;

  const automatic = Boolean(defaultCity && cards && (cards.home.length || cards.search.length));
  const initialTab = automatic ? (localBerlin ? "home"
    : cards?.search.length && (!cards.home.length
      || (defaultCity?.latestSearchAt ?? -Infinity) > (defaultCity?.latestHomeAt ?? -Infinity))
      ? "search" : "home") : undefined;

  const step = viewer && viewer.memberStatus !== "rejected" && restricted ? marketplaceApplicationStep(viewer) : null;
  const message = step === "review"
    ? de ? "Sobald dein Antrag angenommen ist, bist du dem Entdecken aller Angebote und dem Austausch mit anderen Mitgliedern einen Schritt näher."
      : "Once your application is approved, you'll be one step closer to exploring all homes and connecting with other members."
    : step === "activate"
      ? de ? "Vervollständige dein Profil, um alle Angebote zu entdecken und andere Mitglieder zu kontaktieren."
        : "Complete your account activation to explore all postings and connect with other members."
      : de ? "Werde Teil unserer Community, um mehr zu entdecken." : "Join our community to discover more.";
  return <section className="landing-noticeboard">
    <NoticeGlobe de={locale === "de"} live={{
      cities: (cities ?? []).map(({ latestHomeAt: _homeAt, latestSearchAt: _searchAt, homes, searches, ...place }) =>
        ({ ...place, homes: homes > 0, searches: searches > 0 })),
      selected: selected < 0 || distinctCity || (!requested && !automatic) ? null : selected,
      loaded: location, destination, cards, automatic, initialTab, restricted, unavailable: cities === null,
    }} />
    {step && <p className="mx-auto mt-3 px-5 text-center text-sm text-petrol">{message}</p>}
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
        {type !== "search" && <NoticeboardSection id="board" title={de ? "Neue Wohnungsangebote." : "Recent home offers."}
          browse={de ? "Alle Angebote ansehen ›" : "See all homes ›"}
          href={explore("homes")}
          empty={homes.length === 0 && (de ? "Noch keine aktuellen Wohnungsangebote." : "No recent home offers yet.")}>
          {homes.map(home => <li key={home.id} className={noticeboardCardSlot}><HomeRow home={home} locale={locale} homepageHost={hosts.get(home.id) ?? null} /></li>)}
        </NoticeboardSection>}
        {type !== "home" && <NoticeboardSection id="board-people" title={de ? "Neue Wohnungsgesuche." : "Recent home searches."}
          browse={de ? "Alle Gesuche ansehen ›" : "See all searches ›"}
          href={explore("people")}
          empty={!people?.length && (de ? "Noch keine aktuellen Wohnungsgesuche." : "No recent home searches yet.")}>
          {people?.map(({ request, member }) => <li key={request.id} className={noticeboardCardSlot}><PersonRow request={request} member={member} viewer={viewer} locale={locale} homepage /></li>)}
        </NoticeboardSection>}
  </div>;
}

const noticeboardCardSlot = "flex min-w-0 shrink-0 basis-[88%] snap-start sm:basis-auto";

function NoticeboardSection({ id, title, browse, href, empty, children }: {
  id: string; title: string; browse: string; href: string; empty: string | false; children: React.ReactNode;
}) {
  return (
    <section aria-labelledby={id} className="mt-4 first:mt-0 lg:mt-5">
      <div className="flex flex-wrap items-center justify-between gap-x-4">
        <h3 id={id} className="v6-h2">{title}</h3>
        <Link href={href} className="v6-link retro inline-flex min-h-11 items-center text-lg">{browse}</Link>
      </div>
      {empty ? <p className="mt-2 text-sm text-ink-muted">{empty}</p> : (
        <ul className="noticeboard-grid flex snap-x snap-mandatory items-stretch gap-3 overflow-x-auto px-1 pb-1 pt-3 max-sm:-mx-1 sm:grid sm:grid-cols-3 sm:gap-4 sm:overflow-visible lg:gap-8">
          {children}
        </ul>
      )}
    </section>
  );
}
