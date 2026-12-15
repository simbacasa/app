import { RefinedNoticeGlobe } from "./brand-lab/noticeglobe/refined/refined-noticeglobe";
import { Suspense } from "react";
import { NoticeGlobe, NoticeGlobeMarketplace } from "./brand-lab/noticeglobe/noticeglobe";
import { boxAround } from "@/lib/geo";
import { noticeGlobeCities } from "@/lib/noticeglobe";
import { recentHomes } from "@/lib/showcase";
import { canSeeNames } from "@/lib/access";
import { awaitingMarketplaceAdmission } from "@/lib/onboarding-progress";
import { countryName } from "@/lib/explore-locations";
import type { User } from "@/db/schema";
import { PreviewContactRow } from "@/components/member-contact-row";
import { hostsForListings } from "@/lib/search";
import { DetailedSearch } from "@/components/explore/detailed-search";
import { PublishingQuickStart } from "@/components/publishing-quick-start";
import { explorePublishingCopy } from "@/lib/explore-copy";
import { NoticeboardPager } from "@/components/noticeboard-pager";
import { NoticeboardLocationForm } from "@/components/noticeboard-location-form";
import { LionSeal } from "@/components/v6/lion-seal";
import { WindowTitleBar } from "@/components/v6/window-title-bar";
import Link from "next/link";
import { getNoticeboard } from "@/lib/showcase";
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

/*
 * V6 homepage, "The Neighbourhood Edit": a light editorial front page.
 * Headline, one candid photo, two clear ways in, then the
 * noticeboard (real posts or a truthful empty state), the origin and the
 * three promises. Search itself lives on Explore (/search).
 */
export default async function HomePage({ searchParams }: {
  searchParams: Promise<{ location?: string | string[]; searchLocation?: string | string[]; locationCountry?: string | string[]; lang?: string | string[]; action?: string; globe?: string; globeCity?: string; globeCountry?: string; globeLat?: string; globeLng?: string; globeState?: string; globePalette?: string; globeMarker?: string; offerLayout?: string; imageCase?: string; noticeboard?: string }>;
}) {
  const { location, searchLocation, locationCountry, lang, action, globe, globeCity, globeCountry, globeLat, globeLng, globeState, globePalette, globeMarker, offerLayout, imageCase, noticeboard: noticeboardMode } = await searchParams;
  const locale = lang === "de" ? "de" : "en";
  const viewer = await currentUser().catch(() => null);
  if (!viewer || viewer.isBanned || awaitingMarketplaceAdmission(viewer)) return (
    <div className="landing-page">
      <Front signedIn={Boolean(viewer && !viewer.isBanned)} />
      {viewer?.idCheckStatus === "submitted" && !viewer.isBanned && viewer.memberStatus !== "rejected" && (
        <p className="mx-auto max-w-6xl px-5 pt-4 text-sm">
          Awaiting approval. <Link href="/verify" className="v6-link">View your application status</Link>
        </p>
      )}
      <Community />
    </div>
  );
  if (noticeboardMode !== "classic") {
    const review = process.env.NODE_ENV === "development" && process.env.VERCEL_ENV !== "production" && globe === "final";
    return <div className="landing-page">
      <Front signedIn action={action} />
      {review ? <section className="landing-noticeboard">
        <RefinedNoticeGlobe inHomepage searchParams={Promise.resolve({
          lang: locale, city: globeCity, state: globeState, globePalette, offerLayout, imageCase, marker: globeMarker,
        })} />
      </section> : <Suspense fallback={<section className="landing-noticeboard py-4">
        <NoticeGlobeMarketplace de={locale === "de"} />
      </section>}>
        <MemberNoticeGlobe viewer={viewer} locale={locale} city={globeCity} country={globeCountry}
          lat={globeLat} lng={globeLng} />
      </Suspense>}
    </div>;
  }
  const requested = typeof location === "string" ? location : typeof searchLocation === "string" ? searchLocation : undefined;
  const country = requested === undefined ? "DE" : requested !== "all" && typeof locationCountry === "string" && /^[A-Z]{2}$/.test(locationCountry) ? locationCountry : undefined;
  const noticeboard = await getNoticeboard(requested, Boolean(viewer), country);
  const city = noticeboard.options.get(noticeboard.selected)?.city;
  const [hosts, people] = await Promise.all([
    hostsForListings(noticeboard.homes.map(home => home.id)).catch(() => new Map()),
    listMemberSearches({ location: noticeboard.selected, country }).catch(() => null),
  ]);

  return (
    <div className="landing-page">
      <Front signedIn action={action} />
      <Noticeboard {...noticeboard} people={people} city={city} country={country} viewer={viewer} hosts={hosts} locale={locale} />
      <div id="principles" className="mt-6 scroll-mt-6 text-center">
        <HouseRulesTrigger label="Our House Rules" />
      </div>
    </div>
  );
}

function Front({ signedIn, action }: { signedIn: boolean; action?: string }) {
  return (
    <section className="landing-hero" aria-labelledby="landing-title">
      <picture className="landing-landscape" aria-hidden="true">
        <source media="(max-width: 639px)" srcSet="/landing/brushy-peak-mobile.webp" />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/landing/brushy-peak-wide.webp" alt="" fetchPriority="high" />
      </picture>

      <div className="landing-welcome">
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
            <p className="landing-tagline">Home sharing within a curated community.</p>
            <HomeDoors className="landing-actions" resume={action}
              auth={signedIn ? undefined : {
                find: <TelegramEntry embedded next="/join?next=%2F%3Faction%3Dfind" errorReturn="/sign-in?next=%2F%3Faction%3Dfind" failed={false} />,
                share: <TelegramEntry embedded next="/join?next=%2Fnew" errorReturn="/sign-in?next=%2Fnew" failed={false} />,
              }} />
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

function Community() {
  return (
    <section id="principles" aria-labelledby="community-title" className="landing-community mx-auto max-w-6xl scroll-mt-6 px-5 pt-4 sm:pt-5 lg:px-6 lg:pt-6">
      <div className="grid items-start gap-y-6 md:grid-cols-[minmax(0,6fr)_minmax(0,5fr)] md:gap-x-10 md:gap-y-0 lg:gap-x-16">
        <div>
          <h2 id="community-title" className="v6-display text-balance text-petrol text-[clamp(1.875rem,1.4rem+2vw,2.25rem)] md:text-[clamp(2rem,4vw,2.875rem)]">More than a place to stay.</h2>
          <p className="mt-4 max-w-xl text-pretty leading-relaxed text-ink-muted">
            A different way to find and share homes. Discover new places, open your own door and feel a little more at home in the world.
          </p>
          <div className="mt-5 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 md:flex md:flex-wrap md:items-start md:gap-x-5">
            <div className="contents md:block">
              <Link href="/join" className="btn btn-primary min-h-11 max-md:col-span-2">Join the community</Link>
              <p className="text-sm text-ink-muted md:mt-2">Free to join and explore.</p>
            </div>
            <Link href="/sign-in" className="v6-link inline-flex min-h-11 items-center max-md:min-w-11"><span className="hidden md:inline">Already a member? Sign in.</span><span className="md:hidden">Sign in</span></Link>
          </div>
        </div>
        <div className="md:col-span-2 md:mt-9 lg:mt-12">
          <ul className="grid gap-3 md:grid-cols-3 md:gap-5">
            {[
              ["Home to Home", "Sharing more than just a space.", "/landing/welcome-house.png"],
              ["People to People", "A community built on trust.", "/landing/community-together.png"],
              ["Fair & Accessible", "Keeping homes within reach.", "/landing/community-key.png"],
            ].map(([title, detail, icon]) => (
              <li key={title} className="flex items-start gap-3 md:flex-col md:items-center md:gap-2 md:text-center">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={icon} width={28} height={28} alt="" className="shrink-0 [image-rendering:pixelated]" />
                <div><h3 className="v6-h2 text-petrol">{title}</h3><p className="mt-1 text-ink-muted">{detail}</p></div>
              </li>
            ))}
          </ul>
          <div className="mt-2 text-center">
            <HouseRulesTrigger />
          </div>
        </div>
        <div className="md:col-start-2 md:row-start-1">
          <h2 className="v6-h2 text-petrol">How it works.</h2>
          <ol role="list" className="mt-3 grid gap-2 md:mt-4 md:gap-3">
            {[
              ["01", "Join the community", "Create your free account and explore available homes.", "Create your free account."],
              ["02", "Find or share a home", "Browse offers, publish a home search or share your own place.", "Explore homes or publish your own post."],
              ["03", "Connect directly", "Get verified to contact other members and arrange your stay together.", "Get verified and arrange your stay together."],
            ].map(([number, title, detail, mobileDetail]) => (
              <li key={number} className="grid grid-cols-[auto_1fr] items-start gap-x-3">
                <span aria-hidden="true" className="font-retro text-petrol">{number}</span>
                <div>
                  <h3 className="font-semibold text-petrol">{title}</h3>
                  <p className="mt-0.5 text-pretty text-sm leading-relaxed text-ink-muted"><span className="hidden md:inline">{detail}</span><span className="md:hidden">{mobileDetail}</span></p>
                </div>
              </li>
            ))}
          </ol>
          <Link href="/membership" className="v6-link mt-1 inline-flex min-h-11 items-center text-sm">How membership works</Link>
        </div>
      </div>
    </section>
  );
}

/** Real, published homes only, with the same area labels as Explore. */
function Noticeboard({ homes, selected, people, city, country, viewer, hosts, locale }: Awaited<ReturnType<typeof getNoticeboard>> & {
  city?: string;
  country?: string;
  viewer: User | null;
  hosts: Awaited<ReturnType<typeof hostsForListings>>;
  locale: keyof typeof explorePublishingCopy;
  people: Awaited<ReturnType<typeof listMemberSearches>> | null;
}) {
  const locationLabel = city && country ? `${city}, ${countryName(country)}` : city ?? "";
  return (
    <section aria-labelledby="noticeboard-title" className="landing-noticeboard">
      <div className="mx-auto max-w-6xl px-5 pt-4 pb-4 sm:pt-5 lg:px-6 lg:pt-6 lg:pb-6">
        <h2 id="noticeboard-title" className="mb-6 text-left font-retro text-[2.125rem] leading-none text-petrol lg:mb-9 lg:text-[2.5rem]">
          The Noticeboard
        </h2>
        <NoticeboardHeading id="board" title="Recent home offers." kind="search" locale={locale} city={city} country={country}>
          <NoticeboardLocationForm section="board" selected={locationLabel} locale={locale}
            label="Filter recent home offers by location" />
        </NoticeboardHeading>

        <NoticeboardPager key={`offers-${selected}-${country}`} label="Browse recent home offers"
          browse={<NoticeboardBrowse kind="search" locale={locale} />}>
          {homes.map(home => <HomeRow key={home.id} home={home} polaroid locale={locale} footer={<PreviewContactRow complete kind="offer" listingId={home.id} member={hosts.get(home.id)} viewer={viewer} locale={locale} />} />)}
        </NoticeboardPager>
        {homes.length === 0 && (
          <div className="mt-5 max-w-xl border-2 border-petrol bg-[#FFFCF6] shadow-[4px_4px_0_var(--color-line-strong)]">
            <WindowTitleBar label="Noticeboard" />
            <div className="px-5 py-4">
            <p className="text-[1.0625rem] font-medium">{selected ? "No active home offers in this area yet." : "New board, same neighbours."}</p>
            {!selected && <p className="mt-1.5 text-[0.9375rem] leading-relaxed text-ink-muted">
              We&apos;ve just moved over from the Telegram group, so the first homes
              are still to be pinned up. Have a home or room coming free?
            </p>}
            <PublishingQuickStart kind="offer" className="v6-link mt-2 inline-flex min-h-11 items-center">Share it here first</PublishingQuickStart>
            </div>
          </div>
        )}

        <section aria-labelledby="board-people" className="mt-14 lg:mt-16">
          <NoticeboardHeading id="board-people" title="Recent home searches." kind="offer" locale={locale} city={city} country={country}>
            <NoticeboardLocationForm section="board-people" selected={locationLabel} locale={locale}
              label="Filter recent home searches by location" />
          </NoticeboardHeading>
          <NoticeboardPager key={`searches-${selected}-${country}`} label="Browse recent home searches"
            browse={<NoticeboardBrowse kind="offer" locale={locale} />}>
            {people?.map(({ request, member }) => <PersonRow key={request.id} request={request} member={member} viewer={viewer} locale={locale} />)}
          </NoticeboardPager>
          {!people?.length && (
            <p className="mt-2 text-sm text-ink-muted">
              {people === null ? "Home searches couldn’t be loaded." : selected ? "No active home searches in this area yet." : "No active home searches yet."}
            </p>
          )}
        </section>
      </div>
    </section>
  );
}

type NoticeboardAction = { kind: "search" | "offer"; locale: keyof typeof explorePublishingCopy };

function NoticeboardBrowse({ kind, locale }: NoticeboardAction) {
  const params = new URLSearchParams();
  if (kind === "offer") params.set("tab", "people");
  if (locale === "de") params.set("lang", locale);
  return (
    <Link href={params.size ? `/explore?${params}` : "/explore"}
          className="v6-link ml-auto inline-flex min-h-11 items-center text-sm">
      {kind === "search" ? "See all homes ›" : "See all searches ›"}
    </Link>
  );
}

function NoticeboardHeading({ id, title, kind, locale, city, country, children }: NoticeboardAction & {
  id: string;
  title: string;
  city?: string;
  country?: string;
  children: React.ReactNode;
}) {
  const copy = explorePublishingCopy[locale];
  return (
    <div className="mt-1 grid gap-2">
      <h3 id={id} className="v6-h2">{title}</h3>
      <div className="flex flex-wrap items-stretch gap-x-2 sm:gap-x-3">
        <div className="min-w-[6.5rem] flex-1 md:max-w-sm">{children}</div>
        <DetailedSearch tab={kind === "search" ? "homes" : "people"} homepage={{ city, country }} />
        <div className="flex w-full justify-end md:ml-auto md:w-auto">
          <PublishingQuickStart kind={kind} className="v6-link inline-flex min-h-11 items-center gap-1.5 text-sm">
            <span aria-hidden="true">+</span>{copy[kind]}
          </PublishingQuickStart>
        </div>
      </div>
    </div>
  );
}

async function MemberNoticeGlobe({ viewer, locale, city, country, lat, lng }: {
  viewer: User; locale: "en" | "de"; city?: string; country?: string; lat?: string; lng?: string;
}) {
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
    const [homes, people] = await Promise.all([
      recentHomes(12, undefined, false, { ...location, requireAvailableData: true }),
      listMemberSearches({ location: `city:${location.name}`, country: location.country, limit: 12, verifiedOnly: true }),
    ]);
    const hosts = canSeeNames(viewer)
      ? await hostsForListings(homes.map(home => home.id)).catch(() => new Map())
      : new Map();
    return {
      home: homes.map(home => <HomeRow key={home.id} home={home} locale={locale} discovery homepageHost={hosts.get(home.id) ?? null}
        verified={Boolean(hosts.get(home.id)?.idChecked)} />),
      search: people.map(({ request, member }) => <PersonRow key={request.id} request={request} member={member} viewer={viewer}
        locale={locale} discovery homepage verified />),
    };
  })().catch(() => null) : null;

  const destination = location && coordinates
    ? { name: location.name, country: location.country, label: location.name, ...coordinates,
        bbox: boxAround(coordinates.lat, coordinates.lng) }
    : undefined;

  const automatic = Boolean(defaultCity && cards && (cards.home.length || cards.search.length));
  const initialTab = automatic && cards?.search.length && (!cards.home.length
    || (!localBerlin && (defaultCity?.latestSearchAt ?? -Infinity) > (defaultCity?.latestHomeAt ?? -Infinity)))
    ? "search" : undefined;

  return <section className="landing-noticeboard">
    <NoticeGlobe de={locale === "de"} live={{
      cities: (cities ?? []).map(({ latestHomeAt: _homeAt, latestSearchAt: _searchAt, homes, searches, ...place }) =>
        ({ ...place, homes: homes > 0, searches: searches > 0 })),
      selected: selected < 0 || distinctCity || (!requested && !automatic) ? null : selected,
      loaded: location, destination, cards, automatic, initialTab, unavailable: cities === null,
    }} />
  </section>;
}
