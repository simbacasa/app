import type { User } from "@/db/schema";
import { PreviewContactRow } from "@/components/member-contact-row";
import { hostsForListings } from "@/lib/search";
import { exploreHref } from "@/lib/explore-href";
import { PublishingQuickStart } from "@/components/publishing-quick-start";
import { explorePublishingCopy } from "@/lib/explore-copy";
import { NoticeboardLocationForm } from "@/components/noticeboard-location-form";
import { canSeeNames } from "@/lib/access";
import { WindowTitleBar } from "@/components/v6/window-title-bar";
import Link from "next/link";
import { getNoticeboard, noticeboardSelection } from "@/lib/showcase";
import { currentUser } from "@/lib/session";
import { HomeDoors } from "@/components/home-doors";
import { SAMPLES } from "@/components/v3/kit";
import { HomeRow } from "@/components/v6/home-row";
import { PersonRow } from "@/components/v6/person-row";
import { listMemberSearches, listMemberSearchLocations } from "@/lib/requests";
import { PRINCIPLES } from "@/lib/principles";

export const dynamic = "force-dynamic";

/*
 * V6 homepage, "The Neighbourhood Edit": a light editorial front page.
 * Headline, one candid photo, two clear ways in, then the
 * noticeboard (real posts or a truthful empty state), the origin and the
 * three promises. Search itself lives on Explore (/search).
 */
export default async function HomePage({ searchParams }: {
  searchParams: Promise<{ location?: string | string[]; searchLocation?: string | string[]; lang?: string | string[] }>;
}) {
  const { location, searchLocation, lang } = await searchParams;
  const locale = lang === "de" ? "de" : "en";
  const viewer = await currentUser().catch(() => null);
  const [noticeboard, searchLocations] = await Promise.all([
    getNoticeboard(typeof location === "string" ? location : undefined, 3, Boolean(viewer)),
    listMemberSearchLocations().catch(() => []),
  ]);
  const hosts = await hostsForListings(noticeboard.homes.map((home) => home.id)).catch(() => new Map());
  const searchOptions: Awaited<ReturnType<typeof getNoticeboard>>["options"] = new Map();
  for (const { city, areas } of searchLocations) {
    searchOptions.set(`city:${city}`, { label: city, city });
    for (const area of areas ?? []) {
      if (area !== city) searchOptions.set(`area:${area}`, { label: area, city });
    }
  }
  const selectedSearch = noticeboardSelection(typeof searchLocation === "string" ? searchLocation : undefined, searchOptions);
  const people = await listMemberSearches({ location: selectedSearch, limit: 3 }).catch(() => null);

  return (
    <>
      <Front />
      <Noticeboard {...noticeboard} people={people} searchOptions={searchOptions} selectedSearch={selectedSearch} viewer={viewer} hosts={hosts} locale={locale} />
      <Principles />
      <Origin />
    </>
  );
}

function Front() {
  return (
    <section className="mx-auto max-w-6xl px-5 pt-5 pb-6 lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:items-center lg:gap-16 lg:px-6 lg:pt-14 lg:pb-10">
      <div>
        <h1 className="v6-display text-petrol">
          Feeling Home, Wherever You Are!
        </h1>
        <p className="mt-6 hidden max-w-sm text-[1.0625rem] leading-relaxed lg:block">
          Shared by a curated community.
        </p>
        <Actions className="mt-8 hidden lg:grid" />
      </div>

      <figure className="mt-6 border border-line bg-[#FFFCF6] p-2 pb-6 shadow-sm sm:p-3 sm:pb-9 lg:mt-0">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={SAMPLES.dinner.src} alt={SAMPLES.dinner.alt} fetchPriority="high"
             className="block aspect-[1.65] w-full object-cover lg:aspect-[1.25]" />
      </figure>

      <div className="text-center lg:hidden">
        <p className="mx-auto mt-6 max-w-sm text-balance text-base leading-relaxed">
          Shared by a curated community.
        </p>
        <Actions className="mx-auto mt-4 grid" />
      </div>
    </section>
  );
}

/** Each door opens a short pop-up, then goes on to results or the post form. */
function Actions({ className = "" }: { className?: string }) {
  return <HomeDoors className={`max-w-sm gap-2 min-[360px]:grid-cols-2 ${className}`} />;
}

const BOARD_COLS: Record<number, string> = {
  1: "md:max-w-xl",
  2: "md:grid-cols-2",
  3: "md:grid-cols-3",
};

/** Real, published homes only, with the same area labels as Explore. */
function Noticeboard({ homes, options, selected, people, searchOptions, selectedSearch, viewer, hosts, locale }: Awaited<ReturnType<typeof getNoticeboard>> & {
  searchOptions: Awaited<ReturnType<typeof getNoticeboard>>["options"];
  selectedSearch: string;
  viewer: User | null;
  hosts: Awaited<ReturnType<typeof hostsForListings>>;
  locale: keyof typeof explorePublishingCopy;
  people: Awaited<ReturnType<typeof listMemberSearches>> | null;
}) {
  return (
    <section aria-labelledby="board" className="mx-auto max-w-6xl px-5 pt-10 lg:px-6 lg:pt-20">
      <p className="v6-edition">The noticeboard</p>
      <NoticeboardHeading id="board" title="Recent home offers." kind="search" locale={locale} location={options.get(selected)} area={selected.startsWith("area:")}>
        <NoticeboardLocation id="board" name="location" options={options} selected={selected}
          otherName="searchLocation" otherSelected={selectedSearch} locale={locale} />
      </NoticeboardHeading>

      {homes.length > 0 ? (
        // The 3 latest: one under another on phones, in a row from tablets.
        <div className={`mt-3 grid gap-4 md:gap-x-8 ${BOARD_COLS[Math.min(homes.length, 3)]}`}>
          {homes.map((home) => <HomeRow key={home.id} home={home} polaroid locale={locale} footer={<PreviewContactRow kind="offer" listingId={home.id} member={hosts.get(home.id)} viewer={viewer} locale={locale} />} />)}
        </div>
      ) : (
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

      <NoticeboardBrowse kind="search" locale={locale} mobile />
      <section aria-labelledby="board-people" className="mt-10 border-t border-[#E8E1D6] pt-8">
        <NoticeboardHeading id="board-people" title="Recent home searches." kind="offer" locale={locale} location={searchOptions.get(selectedSearch)} area={selectedSearch.startsWith("area:")}>
          <NoticeboardLocation id="board-people" name="searchLocation" options={searchOptions} selected={selectedSearch}
            otherName="location" otherSelected={selected} locale={locale} />
        </NoticeboardHeading>
        {people && people.length > 0 ? (
          <div className={`mt-3 grid gap-4 md:gap-x-8 ${BOARD_COLS[people.length]}`}>
            {people.map(({ request, member }) => <PersonRow key={request.id} request={request} member={canSeeNames(viewer) ? member : undefined} polaroid footer={<PreviewContactRow kind="search" listingId={request.id} member={member} viewer={viewer} locale={locale} />} />)}
          </div>
        ) : (
          <p className="mt-2 text-sm text-ink-muted">
            {people === null ? "Home searches couldn’t be loaded." : selectedSearch ? "No active home searches in this area yet." : "No active home searches yet."}
          </p>
        )}
        <NoticeboardBrowse kind="offer" locale={locale} mobile />
      </section>

    </section>
  );
}

function NoticeboardLocation({ id, name, options, selected, otherName, otherSelected, locale }: {
  id: string;
  name: "location" | "searchLocation";
  options: Awaited<ReturnType<typeof getNoticeboard>>["options"];
  selected: string;
  otherName: "location" | "searchLocation";
  otherSelected: string;
  locale: keyof typeof explorePublishingCopy;
}) {
  const byLabel = ([, a]: [string, { label: string }], [, b]: [string, { label: string }]) => a.label.localeCompare(b.label);
  const cities = [...options].filter(([key]) => key.startsWith("city:")).sort(byLabel);
  const areas = [...options].filter(([key]) => key.startsWith("area:")).sort(byLabel);
  return (
    <NoticeboardLocationForm section={id} name={name} selected={selected}
      otherName={otherName} otherSelected={otherSelected} locale={locale}
      label={name === "location" ? "Filter recent home offers by location" : "Filter recent home searches by location"}>
      {cities.map(([key, city]) => (
        <optgroup key={key} label={city.label}>
          <option value={key}>All of {city.label}</option>
          {areas.filter(([, area]) => area.city === city.city).map(([areaKey, area]) => (
            <option key={areaKey} value={areaKey}>{area.label}</option>
          ))}
        </optgroup>
      ))}
    </NoticeboardLocationForm>
  );
}

type NoticeboardAction = { kind: "search" | "offer"; locale: keyof typeof explorePublishingCopy };

function NoticeboardBrowse({ kind, locale, mobile = false }: NoticeboardAction & { mobile?: boolean }) {
  const params = new URLSearchParams();
  if (kind === "offer") params.set("tab", "people");
  if (locale === "de") params.set("lang", locale);
  return (
    <Link href={params.size ? `/explore?${params}` : "/explore"}
          className={`v6-link min-h-11 items-center text-sm ${mobile ? "mt-2 flex w-fit mx-auto md:hidden" : "hidden md:inline-flex"}`}>
      {kind === "search" ? "See all homes ›" : "See everyone looking ›"}
    </Link>
  );
}

function NoticeboardHeading({ id, title, kind, locale, location, area, children }: NoticeboardAction & {
  id: string;
  title: string;
  location?: { city: string; label: string };
  area: boolean;
  children: React.ReactNode;
}) {
  const copy = explorePublishingCopy[locale];
  const query = { filters: "open", boardCity: location?.city, boardArea: area ? location?.label : undefined, lang: locale === "de" ? locale : undefined };
  return (
    <div className="mt-2 grid gap-2 md:mt-3">
      <div className="flex flex-wrap items-center justify-between gap-x-4">
        <h2 id={id} className="v6-h2">{title}</h2>
        <NoticeboardBrowse kind={kind} locale={locale} />
      </div>
      <div className="flex flex-wrap items-center gap-x-3">
        <div className="min-w-[7rem] flex-1 md:max-w-sm">{children}</div>
        <Link href={exploreHref(kind === "search" ? "homes" : "people", query)}
              className="btn btn-primary min-h-11 gap-2 px-2.5 text-center sm:px-3">
          <span aria-hidden="true" className="relative mr-0.5 size-3 border border-current after:absolute after:-bottom-1 after:-right-1 after:h-px after:w-1.5 after:rotate-45 after:bg-current" />
          {kind === "search" ? copy.findHome : copy.findGuest}
        </Link>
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
 * What we believe, as a printed house-rules sheet taped to the noticeboard
 * above it. The footer's "Principles" links here.
 */
function Principles() {
  return (
    <section aria-labelledby="principles-title" id="principles" className="mx-auto max-w-6xl scroll-mt-6 px-5 pt-14 lg:px-6 lg:pt-24">
      <h2 id="principles-title" className="sr-only">What we believe</h2>
      <div className="relative mx-auto max-w-2xl bg-surface px-5 pt-8 pb-6 shadow-[0_1px_2px_rgb(16_38_36/0.10),0_6px_18px_-8px_rgb(16_38_36/0.18)] sm:px-9 sm:pt-10 sm:pb-8 lg:-rotate-[0.6deg]">
        <span aria-hidden className="tape absolute -top-3 left-1/2 h-6 w-24 -translate-x-1/2 rotate-[-2deg]" />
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
