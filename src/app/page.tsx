import Form from "next/form";
import Link from "next/link";
import { getNoticeboard } from "@/lib/showcase";
import { currentUser } from "@/lib/session";
import { SAMPLES } from "@/components/v3/kit";
import { HomeRow } from "@/components/v6/home-row";
import { PRINCIPLES } from "@/lib/principles";

export const dynamic = "force-dynamic";

/*
 * V6 homepage, "The Neighbourhood Edit": a light editorial front page.
 * Headline, one candid photo, two clear ways in, then the
 * noticeboard (real posts or a truthful empty state), the origin and the
 * three promises. Search itself lives on Explore (/search).
 */
export default async function HomePage({ searchParams }: {
  searchParams: Promise<{ location?: string | string[] }>;
}) {
  const { location } = await searchParams;
  const [noticeboard, viewer] = await Promise.all([
    getNoticeboard(typeof location === "string" ? location : undefined, 4),
    currentUser().catch(() => null),
  ]);

  return (
    <>
      <Front signedIn={!!viewer} />
      <Noticeboard {...noticeboard} />
      <Principles />
      <Origin />
    </>
  );
}

function Front({ signedIn }: { signedIn: boolean }) {
  return (
    <section className="mx-auto max-w-6xl px-5 pt-5 pb-6 lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:items-center lg:gap-16 lg:px-6 lg:pt-14 lg:pb-10">
      <div>
        <h1 className="v6-display text-petrol">
          Feeling Home, Wherever You Are!
        </h1>
        <p className="mt-6 hidden max-w-sm text-[1.0625rem] leading-relaxed lg:block">
          Shared by a curated community.
        </p>
        <Actions className="mt-8 hidden lg:grid" signedIn={signedIn} />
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
        <Actions className="mx-auto mt-4 grid" signedIn={signedIn} />
      </div>
    </section>
  );
}

function Actions({ className = "" }: { className?: string; signedIn?: boolean }) {
  return (
    <div className={`max-w-sm gap-2 min-[360px]:grid-cols-2 ${className}`}>
      <Link href="/search" className="btn btn-primary !min-h-12 w-full">Find a home</Link>
      <Link href="/search?tab=people" className="btn btn-primary !min-h-12 w-full">Share a home</Link>
    </div>
  );
}

const BOARD_COLS: Record<number, string> = {
  1: "md:max-w-xl",
  2: "md:grid-cols-2",
  3: "md:grid-cols-3",
  4: "md:grid-cols-2 min-[75rem]:grid-cols-4",
};

/** Real, published homes only, with the same area labels as Explore. */
function Noticeboard({ homes, options, selected }: Awaited<ReturnType<typeof getNoticeboard>>) {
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
      <h2 id="board" className="v6-h2 mt-3">Recently shared.</h2>

      {homes.length > 0 ? (
        // Phones: the 3 latest, one under another. From tablets: up to 4,
        // 2 by 2, then one row of 4 from 1200px; 3 or fewer sit in one row
        // so there's never a lone card.
        <div className={`mt-1 grid divide-y divide-[#E8E1D6] md:gap-x-8 md:divide-y-0 ${BOARD_COLS[Math.min(homes.length, 4)]}`}>
          {homes.map((home, i) => (
            <div key={home.id} className={i === 3 ? "max-md:hidden" : undefined}><HomeRow home={home} /></div>
          ))}
        </div>
      ) : (
        <div className="mt-5 max-w-xl border-l-2 border-gold pl-4">
          <p className="text-[1.0625rem] font-medium">New board, same neighbours.</p>
          <p className="mt-1.5 text-[0.9375rem] leading-relaxed text-ink-muted">
            We&apos;ve just moved over from the Telegram group, so the first homes
            are still to be pinned up. Have a room or a flat coming free?
          </p>
          <Link href="/new" className="v6-link mt-2 inline-flex min-h-11 items-center">Share it here first</Link>
        </div>
      )}

      <div className="mt-6 border-t border-[#E8E1D6] pt-6 lg:flex lg:items-center lg:gap-6">
        <p className="text-[0.9375rem]">Looking for something else?</p>
        <p className="mt-1 text-sm text-ink-muted lg:mt-0 lg:flex-1">
          Post a home search with your dates and budget. Visitors can see the basics, and the search is shared in the
          community&apos;s Telegram group. You&apos;ll see the homes that fit as they come in.
        </p>
        <Link href="/requests/new" className="btn btn-secondary mt-3 lg:mt-0">Post a home search</Link>
      </div>
    </section>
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
