import { Suspense } from "react";
import Link from "next/link";
import { SearchForm } from "@/components/search-form";
import { recentHomes, type ShowcaseHome } from "@/lib/showcase";
import { photoUrl } from "@/lib/photos";
import { formatMoney } from "@/lib/pricing";
import { SunRays } from "@/components/brand/sun-rays";
import { SnapshotPhoto } from "@/components/brand/snapshot";
import { HomeHero } from "@/components/v3/hero";
import { Noticeboard, AboutWindow } from "@/components/v3/noticeboard";
import { SAMPLES, Icon, TapeLabel } from "@/components/v3/kit";
import { PrideTicket } from "@/components/v3/pride";

export const dynamic = "force-dynamic";

/*
 * The homepage: brand layer on top (hero, promise, origin), product core in
 * the middle (the search, unchanged). Two equal ways in: find a home, share
 * a home.
 */
export default async function HomePage() {
  const homes = await recentHomes(6);

  return (
    <>
      <HomeHero />
      <Board homes={homes} />
      <FindSection />
      <Promise />
      {homes.length >= 3 && <Recent homes={homes} />}
      <Origin />
      <ShareSection />
      <PrideBand />
    </>
  );
}

/**
 * The noticeboard straight under the hero. On phones it rises out of the
 * petrol hero like a sheet of card; on desktop it sits on the cream canvas
 * with the "about" window and the skyline beside it.
 */
function Board({ homes }: { homes: ShowcaseHome[] }) {
  return (
    <section aria-label="Community noticeboard" className="relative">
      <div aria-hidden className="v3-petrol absolute inset-x-0 top-0 h-10 lg:hidden" />
      <div aria-hidden className="v3-canvas absolute inset-0 -z-10 hidden lg:block" />
      <div className="relative mx-auto max-w-7xl sm:px-6 lg:grid lg:grid-cols-[1fr_15rem] lg:gap-6 lg:pb-6">
        <Noticeboard homes={homes} />
        <aside className="relative hidden lg:block" aria-label="About SimbaCasa">
          <SunRays className="pointer-events-none absolute -right-2 -top-6 w-28 text-gold" only={(i) => i >= 1 && i <= 4} />
          <AboutWindow className="relative mt-10" />
          {/* The skyline: the TV tower sample, printed in one ink. */}
          <div className="relative mt-6 aspect-[3/4] overflow-hidden [mask-image:linear-gradient(to_bottom,transparent,black_30%)]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={SAMPLES.tvTower.src} alt="" className="absolute inset-0 size-full object-cover text-transparent mix-blend-multiply grayscale contrast-[1.6] brightness-[1.05] opacity-80" />
          </div>
        </aside>
      </div>
    </section>
  );
}

function FindSection() {
  return (
    <section id="find" className="mx-auto grid max-w-7xl scroll-mt-4 gap-10 px-4 pt-20 sm:px-6 sm:pt-28 lg:grid-cols-[1fr_1.35fr]">
      <div>
        <p className="retro text-[1.25rem] tracking-[0.06em] text-petrol">FIND A HOME</p>
        <h2 className="v3-title mt-3 max-w-[13ch]">Tell us the dates you actually need.</h2>
        <p className="mt-5 max-w-sm text-body text-ink-muted">
          We&apos;ll show what fits, and then what nearly fits. Hosts here are
          often flexible: a near miss is worth a hello.
        </p>
      </div>
      <div>
        <Suspense fallback={<div className="card h-64 animate-pulse" />}>
          <SearchForm />
        </Suspense>
        <p className="mt-3 text-sm text-ink-muted">
          Rather keep a search running?{" "}
          <Link href="/requests/new" className="link text-ink">Post what you&apos;re looking for</Link>
        </p>
      </div>
    </section>
  );
}

function Promise() {
  const items: [Parameters<typeof Icon>[0]["name"], string, React.ReactNode][] = [
    ["verified", "Verified people.",
      <>Everyone who publishes a home or a search has their ID checked by one of our admins first. Hosts and seekers, same rule.</>],
    ["fair", "Fair prices.",
      <>Hosts sign the Fair Rent Pledge: no profit on someone who needs a home. Does a price seem unfair? Report it and we&apos;ll take a look.</>],
    ["people", "Shared homes.",
      <>Rooms and flats, offered member to member. You arrange everything directly with each other.</>],
  ];
  return (
    <section className="mx-auto max-w-7xl px-4 pt-24 sm:px-6 sm:pt-32">
      <div className="grid gap-10 border-t-[1.5px] border-ink pt-8 md:grid-cols-3">
        {items.map(([icon, h, p]) => (
          <div key={h}>
            <Icon name={icon} className="size-10 text-petrol" />
            <p className="v3-title mt-4 !text-[clamp(1.5rem,1.2rem+1vw,2rem)]">{h}</p>
            <p className="mt-3 text-[0.9375rem] leading-relaxed text-ink-muted">{p}</p>
          </div>
        ))}
      </div>
      <p className="mt-8 text-sm">
        <Link href="/about#trust" className="btn-tertiary">How verification works</Link>
      </p>
    </section>
  );
}

function Recent({ homes }: { homes: ShowcaseHome[] }) {
  return (
    <section className="mx-auto max-w-7xl px-4 pt-24 sm:px-6 sm:pt-32">
      <div className="flex items-end justify-between gap-4">
        <h2 className="v3-title">Recently shared.</h2>
        <Link href="#find" className="btn-tertiary shrink-0">Search by dates</Link>
      </div>
      <div className="mt-8 grid grid-cols-2 gap-x-4 gap-y-8 lg:grid-cols-3">
        {homes.slice(0, 6).map((h) => (
          <Link key={h.id} href={`/listing/${h.id}`} className="group block">
            <SnapshotPhoto src={photoUrl(h.coverPhotoKey, 800)} date={h.createdAt}
                           className="aspect-[4/3] rounded-md" imgClassName="transition-transform duration-500 group-hover:scale-[1.02]" />
            <p className="mt-3 line-clamp-1 text-title font-semibold tracking-[-0.01em]">{h.title}</p>
            <p className="mt-0.5 text-sm text-ink-muted">
              {h.area} · <span className="tabular-nums text-ink">
                {h.priceMonthCents ? `${formatMoney(h.priceMonthCents, h.currency)} / month` : `${formatMoney(h.pricePerNightCents, h.currency)} / night`}
              </span>
            </p>
          </Link>
        ))}
      </div>
    </section>
  );
}

/** Where it came from. The 17,000 figure is from the brief and needs checking before launch. */
function Origin() {
  return (
    <section className="mx-auto max-w-7xl px-4 pt-24 sm:px-6 sm:pt-32">
      <div className="v3-board relative overflow-hidden rounded-[18px] px-6 py-12 sm:px-12 sm:py-16">
        <TapeLabel className="absolute -top-0.5 left-6 sm:left-12" tilt={-3}>How it started</TapeLabel>
        <div className="relative grid gap-8 md:grid-cols-[auto_1fr] md:items-end">
          <p className="text-[clamp(4.5rem,3rem+7vw,10rem)] leading-[0.82] tracking-[-0.04em] text-petrol"
             style={{ fontFamily: "var(--font-display)", fontWeight: 800, fontVariationSettings: '"SOFT" 60, "WONK" 1' }}>17,000</p>
          <div className="max-w-md md:pb-3">
            <p className="text-[1.625rem] font-bold leading-tight tracking-[-0.02em]">people, one group chat.</p>
            <p className="mt-3 text-[0.9375rem] leading-relaxed text-ink-muted">
              SimbaCasa grew out of a Berlin Telegram group of about 17,000
              people helping each other find somewhere to live. This is the
              same idea with a little more structure: everyone who joins here
              is approved, and everyone who posts is verified.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}

function ShareSection() {
  const steps: [string, string][] = [
    ["Post your place", "A room for a month or a flat for the summer. Paste your Telegram post and we'll draft it for you."],
    ["Verify once", "An admin checks your ID before your first post. Seekers do the same."],
    ["Meet people, not applications", "Near-miss matching shows your place to people whose dates almost fit. Say hello on Telegram."],
  ];
  return (
    <section className="mx-auto grid max-w-7xl gap-10 px-4 pt-24 sm:px-6 sm:pt-32 lg:grid-cols-[1fr_1.35fr]">
      <div>
        <p className="retro text-[1.25rem] tracking-[0.06em] text-petrol">SHARE A HOME</p>
        <h2 className="v3-title mt-3 max-w-[12ch]">Have a room or a flat to share?</h2>
        <div className="mt-7 flex flex-wrap gap-3">
          <Link href="/new" className="btn btn-primary">Share a home</Link>
          <Link href="/requests/new" className="btn btn-secondary">Post a home search</Link>
        </div>
      </div>
      <ol className="grid gap-6 sm:grid-cols-3">
        {steps.map(([h, p], i) => (
          <li key={h} className="border-t-[1.5px] border-ink pt-4">
            <span className="retro text-[1.5rem] text-petrol">{String(i + 1).padStart(2, "0")}</span>
            <p className="mt-1 font-semibold">{h}</p>
            <p className="mt-1.5 text-sm text-ink-muted">{p}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}

function PrideBand() {
  return (
    <section className="mx-auto max-w-7xl px-4 pt-24 sm:px-6 sm:pt-32">
      <div className="v3-petrol grain on-petrol relative overflow-hidden rounded-[18px]">
        <SunRays className="pointer-events-none absolute -bottom-[70%] -left-[14%] w-[52%] min-w-[420px] text-gold/90" />
        <div className="relative z-[2] grid gap-10 px-6 py-12 sm:px-12 sm:py-16 md:grid-cols-[1fr_1.1fr] md:items-center">
          <div className="md:order-2">
            <p className="retro text-[1.25rem] text-gold">THE FIRST PRIDE · 001—100</p>
            <h2 className="v3-title mt-3 max-w-[14ch] text-background">100 hosts. One new beginning.</h2>
            <p className="mt-4 max-w-md text-background/85">
              The first hundred hosts get three months free. Help shape a
              community before it has a shape.
            </p>
            <Link href="/first-pride" className="btn btn-gold mt-7">Become one of the first</Link>
          </div>
          <div className="md:order-1">
            <PrideTicket notchBg="var(--color-petrol)" className="mx-auto -rotate-[3deg]" />
          </div>
        </div>
      </div>
    </section>
  );
}
