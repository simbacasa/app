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
import { HomeDoors } from "@/components/home-doors";
import { SAMPLES } from "@/components/v3/kit";
import { HomeRow } from "@/components/v6/home-row";
import { PersonRow } from "@/components/v6/person-row";
import { listMemberSearches } from "@/lib/requests";
import { PRINCIPLES } from "@/lib/principles";

export const dynamic = "force-dynamic";

/*
 * V6 homepage, "The Neighbourhood Edit": a light editorial front page.
 * Headline, one candid photo, two clear ways in, then the
 * noticeboard (real posts or a truthful empty state), the origin and the
 * three promises. Search itself lives on Explore (/search).
 */
export default async function HomePage({ searchParams }: {
  searchParams: Promise<{ location?: string | string[]; searchLocation?: string | string[]; locationCountry?: string | string[]; lang?: string | string[] }>;
}) {
  const { location, searchLocation, locationCountry, lang } = await searchParams;
  const locale = lang === "de" ? "de" : "en";
  const viewer = await currentUser().catch(() => null);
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
      <Front />
      <Noticeboard {...noticeboard} people={people} city={city} country={country} viewer={viewer} hosts={hosts} locale={locale} />
      <Principles />
      <Origin />
    </div>
  );
}

function Front() {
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
            <p className="landing-tagline">Shared by a curated community.</p>
            <HomeDoors className="landing-actions" />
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
    <section aria-labelledby="noticeboard-title" className="mx-auto max-w-6xl px-5 pt-4 sm:pt-5 lg:px-6 lg:pt-6">
      <h2 id="noticeboard-title" className="text-left font-retro text-xl leading-none text-petrol sm:text-[1.4375rem]">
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
            are still to be pinned up. Have a room or a flat coming free?
          </p>}
          <PublishingQuickStart kind="offer" className="v6-link mt-2 inline-flex min-h-11 items-center">Share it here first</PublishingQuickStart>
          </div>
        </div>
      )}

      <section aria-labelledby="board-people" className="mt-10 border-t border-[#E8E1D6] pt-8">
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
        <DetailedSearch tab={kind === "search" ? "homes" : "people"} noticeboard={{ city, country }} />
        <div className="flex w-full justify-end md:ml-auto md:w-auto">
          <PublishingQuickStart kind={kind} className="v6-link inline-flex min-h-11 items-center gap-1.5 text-sm">
            <span aria-hidden="true">+</span>{copy[kind]}
          </PublishingQuickStart>
        </div>
      </div>
    </div>
  );
}

/** The community’s beginnings and the link to Our Story. */
function Origin() {
  return (
    <section aria-labelledby="origin" className="mx-auto max-w-6xl px-5 pt-14 lg:max-w-[40rem] lg:px-6 lg:pt-24 lg:text-center">
      <h2 id="origin" className="v6-h2 text-petrol">A place of our own.</h2>
      <div className="mt-4 max-w-md lg:mx-auto lg:max-w-none">
        <p className="text-pretty text-[0.9375rem] leading-relaxed text-ink-muted">
          What started as a Telegram group in Berlin has grown into a community of thousands of people finding and sharing homes.
          Now, we’re creating a home for the community itself - making it easier to find each other, share our spaces and build connections based on trust.
        </p>
        <Link href="/about" className="v6-link mt-1 inline-flex min-h-11 items-center">Discover our story</Link>
      </div>
    </section>
  );
}

/**
 * What we believe, as a printed house-rules sheet on the noticeboard
 * above it. The footer's "Principles" links here.
 */
function Principles() {
  return (
    <section aria-labelledby="principles-title" id="principles" className="mx-auto max-w-6xl scroll-mt-6 px-5 pt-14 lg:px-6 lg:pt-24">
      <h2 id="principles-title" className="sr-only">What we believe</h2>
      <div className="mx-auto max-w-2xl border border-line bg-paper px-5 pt-8 pb-6 sm:px-9 sm:pt-10 sm:pb-8">
        <p className="retro text-[1.25rem] leading-none text-petrol">HOUSE RULES · SIMBACASA</p>
        <ol className="mt-5 space-y-4">
          {PRINCIPLES.map(([t, d], i) => (
            <li key={t} className="grid grid-cols-[1.75rem_1fr] gap-x-3 sm:grid-cols-[2.25rem_1fr]">
              <span aria-hidden className="display text-[2rem] leading-[0.9] text-petrol sm:text-[2.5rem]">{i + 1}</span>
              <div className="text-base leading-relaxed text-ink">
                <h3 className="font-semibold">{t}</h3>
                <p className="mt-1">{d}</p>
                {i === 4 && (
                  <Link href="/about#trust" className="v6-link mt-1 inline-flex min-h-11 items-center">How trust works here</Link>
                )}
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
