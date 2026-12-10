import { PublishingQuickStart } from "@/components/publishing-quick-start";
import { explorePublishingCopy } from "@/lib/explore-copy";
import Form from "next/form";
import { canSeeNames } from "@/lib/access";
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
  searchParams: Promise<{ location?: string | string[]; lang?: string | string[] }>;
}) {
  const { location, lang } = await searchParams;
  const locale = lang === "de" ? "de" : "en";
  const viewer = await currentUser().catch(() => null);
  const noticeboard = viewer ? await getNoticeboard(typeof location === "string" ? location : undefined, 3) : null;
  const people = noticeboard ? await listMemberSearches({ location: noticeboard.selected, limit: 3 }).catch(() => null) : null;

  return (
    <>
      <Front />
      {/* No posts without a Telegram sign-in (src/lib/access.ts). */}
      {noticeboard ? <Noticeboard {...noticeboard} people={people} canSeePeople={canSeeNames(viewer)} locale={locale} /> : <SignInForBoard />}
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
function Noticeboard({ homes, options, selected, people, canSeePeople, locale }: Awaited<ReturnType<typeof getNoticeboard>> & {
  canSeePeople: boolean;
  locale: keyof typeof explorePublishingCopy;
  people: Awaited<ReturnType<typeof listMemberSearches>> | null;
}) {
  const cities = [...options].filter(([key]) => key.startsWith("city:"))
    .sort(([, a], [, b]) => a.label.localeCompare(b.label));
  const areas = [...options].filter(([key]) => key.startsWith("area:"))
    .sort(([, a], [, b]) => a.label.localeCompare(b.label));
  return (
    <section aria-labelledby="board" className="mx-auto max-w-6xl px-5 pt-10 lg:px-6 lg:pt-20">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="v6-edition">The noticeboard</p>
        {cities.length > 0 && (
          <Form action="/#board" className="flex max-w-full items-center gap-2">
            {locale === "de" && <input type="hidden" name="lang" value={locale} />}
            <label htmlFor="noticeboard-location" className="sr-only">City or area</label>
            <select key={selected} id="noticeboard-location" name="location" defaultValue={selected}
                    className="field min-w-0 max-w-[min(55vw,16rem)] text-sm">
              <option value="">All locations</option>
              {cities.map(([key, city]) => (
                <optgroup key={key} label={city.label}>
                  <option value={key}>All of {city.label}</option>
                  {areas.filter(([, area]) => area.city === city.city).map(([areaKey, area]) => (
                    <option key={areaKey} value={areaKey}>{area.label}</option>
                  ))}
                </optgroup>
              ))}
            </select>
            <button type="submit" className="btn btn-secondary">Show</button>
          </Form>
        )}
      </div>
      <div className="mt-3">
        <NoticeboardHeading id="board" title="Recent home offers." browse="See all homes ›" kind="search" locale={locale} />
      </div>

      {homes.length > 0 ? (
        // The 3 latest: one under another on phones, in a row from tablets.
        <div className={`mt-1 grid divide-y divide-[#E8E1D6] md:gap-x-8 md:divide-y-0 ${BOARD_COLS[Math.min(homes.length, 3)]}`}>
          {homes.map((home) => <HomeRow key={home.id} home={home} />)}
        </div>
      ) : (
        <div className="mt-5 max-w-xl border-2 border-petrol bg-[#FFFCF6] shadow-[4px_4px_0_var(--color-line-strong)]">
          <WindowTitleBar label="Noticeboard" />
          <div className="px-5 py-4">
          <p className="text-[1.0625rem] font-medium">New board, same neighbours.</p>
          <p className="mt-1.5 text-[0.9375rem] leading-relaxed text-ink-muted">
            We&apos;ve just moved over from the Telegram group, so the first homes
            are still to be pinned up. Have a room or a flat coming free?
          </p>
          <PublishingQuickStart kind="offer" className="v6-link mt-2 inline-flex min-h-11 items-center">Share it here first</PublishingQuickStart>
          </div>
        </div>
      )}

      <section aria-labelledby="board-people" className="mt-10 border-t border-[#E8E1D6] pt-8">
        <NoticeboardHeading id="board-people" title="Recent home searches." browse="See everyone looking ›" kind="offer" locale={locale} />
        {people && people.length > 0 ? (
          <div className={`mt-1 grid divide-y divide-[#E8E1D6] md:gap-x-8 md:divide-y-0 ${BOARD_COLS[people.length]}`}>
            {people.map(({ request, member }) => <PersonRow key={request.id} request={request} member={canSeePeople ? member : undefined} />)}
          </div>
        ) : (
          <p className="mt-2 text-sm text-ink-muted">
            {people === null ? "Home searches couldn’t be loaded." : selected ? "No active home searches in this area yet." : "No active home searches yet."}
          </p>
        )}
      </section>

    </section>
  );
}

function NoticeboardHeading({ id, title, browse, kind, locale }: {
  id: string;
  title: string;
  browse: string;
  kind: "search" | "offer";
  locale: keyof typeof explorePublishingCopy;
}) {
  const params = new URLSearchParams();
  if (kind === "offer") params.set("tab", "people");
  if (locale === "de") params.set("lang", locale);
  return (
    <div className="grid gap-y-1 md:flex md:flex-wrap md:items-center md:justify-between md:gap-x-5">
      <h2 id={id} className="v6-h2">{title}</h2>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 md:gap-x-5">
        <Link href={params.size ? `/explore?${params}` : "/explore"} className="v6-link inline-flex min-h-11 items-center text-sm">
          {browse}
        </Link>
        <PublishingQuickStart kind={kind}
          className="btn btn-primary min-h-11 max-w-full gap-2 whitespace-normal px-3 text-center">
          <span aria-hidden="true" className="shrink-0">+</span>
          {explorePublishingCopy.en[kind]}
        </PublishingQuickStart>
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

/** Visitors: the board is for people signed in with Telegram. */
function SignInForBoard() {
  return (
    <section aria-labelledby="board" className="mx-auto max-w-6xl px-5 pt-10 lg:px-6 lg:pt-20">
      <p className="v6-edition">The noticeboard</p>
      <div className="mt-3 max-w-xl border-2 border-petrol bg-[#FFFCF6] shadow-[4px_4px_0_var(--color-line-strong)]">
        <WindowTitleBar label="Noticeboard" />
        <div className="px-5 py-4">
          <h2 id="board" className="text-[1.0625rem] font-medium">Homes and people looking, for our community.</h2>
          <p className="mt-1.5 text-[0.9375rem] leading-relaxed text-ink-muted">
            Sign in with Telegram to see what&apos;s on the board.
          </p>
          <Link href="/sign-in?next=%2Fexplore" className="btn btn-primary mt-3">Sign in with Telegram</Link>
        </div>
      </div>
    </section>
  );
}
