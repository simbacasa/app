import Form from "next/form";
import Link from "next/link";
import { getNoticeboard } from "@/lib/showcase";
import { currentUser } from "@/lib/session";
import { SAMPLES } from "@/components/v3/kit";
import { HomeRow } from "@/components/v6/home-row";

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
    getNoticeboard(typeof location === "string" ? location : undefined, 3),
    currentUser().catch(() => null),
  ]);

  return (
    <>
      <Front signedIn={!!viewer} />
      <Noticeboard {...noticeboard} />
      <Origin />
      <Promises />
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
      <Link href="/new" className="btn btn-primary !min-h-12 w-full">Share a home</Link>
    </div>
  );
}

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
        <div className="mt-1 grid divide-y divide-[#E8E1D6] lg:grid-cols-2 lg:gap-x-12 lg:divide-y-0">
          {homes.map((home) => <HomeRow key={home.id} home={home} />)}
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
          Post a home search with your dates and budget. Approved members can see it, it&apos;s shared in the
          community&apos;s Telegram group. You&apos;ll see the homes that fit as they come in.
        </p>
        <Link href="/requests/new" className="btn btn-secondary mt-3 lg:mt-0">Post a home search</Link>
      </div>
    </section>
  );
}

/** Where it came from: about 17,000 people in the Telegram group (confirmed by Boris, Dec 2026). Historical, not a live count. */
function Origin() {
  return (
    <section aria-labelledby="origin" className="mx-auto max-w-6xl px-5 pt-14 lg:grid lg:grid-cols-[minmax(0,auto)_1fr] lg:items-end lg:gap-14 lg:px-6 lg:pt-24">
      <h2 id="origin" className="v6-h2 text-petrol">A place of our own.</h2>
      <div className="mt-4 max-w-md lg:mt-0">
        <p className="text-[0.9375rem] leading-relaxed text-ink-muted">
          SimbaCasa grew out of a Berlin Telegram group of about 17,000 people
          helping each other find somewhere to live. Now that community has a site of its own.
        </p>
        <Link href="/about" className="v6-link mt-2 inline-flex min-h-11 items-center">Our story</Link>
      </div>
    </section>
  );
}

function Promises() {
  const items: [string, React.ReactNode][] = [
    ["Approved members.", "A SimbaCasa admin reviews every request to join."],
    ["Fair prices.", <>Hosts sign the Fair Rent Pledge: no profit on someone who needs a home. A price seems unfair? Report it.</>],
    ["Shared homes.", <>Rooms and flats, member to member. You arrange everything directly with each other.</>],
  ];
  return (
    <section className="mx-auto max-w-6xl px-5 pt-14 lg:px-6 lg:pt-24">
      <dl className="grid gap-6 md:grid-cols-3 md:gap-10">
        {items.map(([h, p]) => (
          <div key={h}>
            <dt className="v6-h2 !text-[1.375rem]">{h}</dt>
            <dd className="mt-1.5 text-[0.9375rem] leading-relaxed text-ink-muted">{p}</dd>
          </div>
        ))}
      </dl>
      <Link href="/about#trust" className="v6-link mt-4 inline-flex min-h-11 items-center">How trust works</Link>
    </section>
  );
}
