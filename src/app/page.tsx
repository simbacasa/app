import Link from "next/link";
import { recentHomes, type ShowcaseHome } from "@/lib/showcase";
import { currentUser } from "@/lib/session";
import { LAUNCH_OFFER, chargingNotice } from "@/lib/launch-copy";
import { SAMPLES } from "@/components/v3/kit";
import { HomeRow } from "@/components/v6/home-row";

export const dynamic = "force-dynamic";

/*
 * V6 homepage, "The Neighbourhood Edit": a light editorial front page.
 * Headline, one candid photo with a small stamp, two clear ways in, then the
 * noticeboard (real posts or a truthful empty state), the origin and the
 * three promises. Search itself lives on Explore (/search).
 */
export default async function HomePage() {
  const [homes, viewer] = await Promise.all([
    recentHomes(4),
    currentUser().catch(() => null),
  ]);

  return (
    <>
      <Front signedIn={!!viewer} />
      <Noticeboard homes={homes} />
      <Origin />
      <Promises />
      <Pride />
    </>
  );
}

function Front({ signedIn }: { signedIn: boolean }) {
  return (
    <section className="mx-auto max-w-6xl px-5 pt-5 pb-6 lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:items-center lg:gap-16 lg:px-6 lg:pt-14 lg:pb-10">
      <div>
        <p className="v6-edition flex justify-between lg:justify-start lg:gap-10">
          <span>Berlin, with love.</span><span>01 / Community</span>
        </p>
        <h1 className="v6-display mt-4 text-petrol lg:mt-8">
          Find your people.<br />Find your place.
        </h1>
        <p className="mt-6 hidden max-w-sm text-[1.0625rem] leading-relaxed lg:block">
          Rooms, flatshares and sublets.<br />From one person to another.
        </p>
        <Actions className="mt-8 hidden lg:grid" signedIn={signedIn} />
      </div>

      <figure className="relative mt-6 mr-3 lg:mt-0 lg:mr-6">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={SAMPLES.dinner.src} alt={SAMPLES.dinner.alt} fetchPriority="high"
             className="block aspect-[1.65] w-full object-cover lg:aspect-[1.25]" />
        <figcaption className="mt-2 flex justify-between gap-2 text-[0.6875rem] text-ink-muted">
          <span>Somewhere in Berlin.</span><span>Sample photograph, not members</span>
        </figcaption>
        <span className="v6-stamp absolute -right-3 bottom-9 lg:-right-6 lg:bottom-14 lg:text-[1.25rem]" aria-hidden>
          Room for<br />one more.
        </span>
      </figure>

      <div className="lg:hidden">
        <p className="mt-6 text-base leading-relaxed">
          Rooms, flatshares and sublets.<br />From one person to another.
        </p>
        <Actions className="mt-4 grid" signedIn={signedIn} />
      </div>
    </section>
  );
}

function Actions({ className = "" }: { className?: string; signedIn?: boolean }) {
  return (
    <div className={`max-w-sm gap-2 ${className}`}>
      <Link href="/search" className="btn btn-primary !min-h-12 w-full">Find a home</Link>
      <Link href="/new" className="v6-link inline-flex min-h-11 items-center justify-center lg:justify-start">
        Share a home
      </Link>
      <p className="mt-1 text-[0.8125rem] text-ink-muted lg:mt-3">Approved members. Fair prices. Shared homes.</p>
    </div>
  );
}

/** Real, published homes only. The search side invites (People looking comes in Sprint 2). */
function Noticeboard({ homes }: { homes: ShowcaseHome[] }) {
  return (
    <section aria-labelledby="board" className="mx-auto max-w-6xl px-5 pt-10 lg:px-6 lg:pt-20">
      <p className="v6-edition flex justify-between"><span>The noticeboard</span><span>Berlin</span></p>
      <h2 id="board" className="v6-h2 mt-3">Recently shared.</h2>

      {homes.length > 0 ? (
        <div className="mt-1 grid divide-y divide-[#E8E1D6] lg:grid-cols-2 lg:gap-x-12 lg:divide-y-0">
          {homes.slice(0, 4).map((h, i) => (
            <div key={h.id} className={i > 1 ? "hidden lg:block" : ""}><HomeRow home={h} /></div>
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
          Post a home search with your dates and budget. Approved members can see it, it&apos;s shared in the
          community&apos;s Telegram group, and it shows you every home that fits.
        </p>
        <Link href="/requests/new" className="btn btn-secondary mt-3 lg:mt-0">Post a home search</Link>
      </div>
    </section>
  );
}

/** Where it came from: about 17,000 people in the Telegram group (confirmed by Boris, Dec 2026). Historical, not a live count. */
function Origin() {
  return (
    <section className="mx-auto max-w-6xl px-5 pt-14 lg:grid lg:grid-cols-[auto_1fr] lg:items-end lg:gap-14 lg:px-6 lg:pt-24">
      <div>
        <p className="v6-edition">From the group chat</p>
        <p className="mt-3 font-[family-name:var(--font-display)] text-[3.25rem] leading-none tracking-[-0.04em] text-petrol lg:text-[5.5rem]">
          17,000.
        </p>
      </div>
      <div className="mt-4 max-w-md lg:mt-0">
        <h2 className="v6-h2">People. One community.</h2>
        <p className="mt-2 text-[0.9375rem] leading-relaxed text-ink-muted">
          SimbaCasa grew out of a Berlin Telegram group of about 17,000 people
          helping each other find somewhere to live. Now it has a place of its
          own, where every member is approved by the community first.
        </p>
        <Link href="/about" className="v6-link mt-2 inline-flex min-h-11 items-center">Our story</Link>
      </div>
    </section>
  );
}

function Promises() {
  const items: [string, React.ReactNode][] = [
    ["Approved members.", <>Every member is approved by the community before they can post. That isn&apos;t an official ID check: how we verify identity is still being decided.</>],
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

/** Campaign, kept apart and short: the pilot. The launch offer is planned, not live. */
function Pride() {
  return (
    <section className="mx-auto max-w-6xl px-5 pt-14 lg:px-6 lg:pt-24">
      <div className="bg-gold-tint px-5 py-7 lg:flex lg:items-center lg:justify-between lg:gap-10 lg:px-10">
        <div>
          <p className="v6-edition">The First Pride</p>
          <p className="v6-h2 mt-2">Our pilot: about 30 to 50 members try SimbaCasa first.</p>
          <p className="mt-1 text-sm text-ink-muted">{chargingNotice() ?? LAUNCH_OFFER}</p>
        </div>
        <Link href="/first-pride" className="v6-link mt-3 inline-flex min-h-11 shrink-0 items-center lg:mt-0">Read about it</Link>
      </div>
    </section>
  );
}
