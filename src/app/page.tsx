import { Suspense } from "react";
import Link from "next/link";
import { SearchForm } from "@/components/search-form";
import { recentHomes, type ShowcaseHome } from "@/lib/showcase";
import { photoUrl } from "@/lib/photos";
import { formatMoney } from "@/lib/pricing";
import { SunRays } from "@/components/brand/sun-rays";
import { SnapshotPhoto } from "@/components/brand/snapshot";
import { Sticker } from "@/components/brand/sticker";
import { FirstPrideCard } from "@/components/brand/member-card";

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
      <Hero homes={homes} />
      <FindSection />
      <Promise />
      {homes.length >= 3 && <Recent homes={homes} />}
      <Origin />
      <ShareSection />
      <PrideBand />
    </>
  );
}

function Hero({ homes }: { homes: ShowcaseHome[] }) {
  const photos = homes.slice(0, 2);
  return (
    <section className="surface-petrol grain on-petrol relative overflow-hidden">
      {/* The sun rising into the frame: the logo's rays, cropped. */}
      <SunRays className="absolute -right-[40%] -bottom-[62%] w-[110vw] text-gold sm:-right-[14%] sm:-bottom-[78%] sm:w-[min(820px,80vw)] motion-safe:animate-rays" />

      <div className="relative z-[2] mx-auto max-w-6xl px-4 pt-14 pb-36 sm:pt-24 sm:pb-24 grid gap-12 lg:grid-cols-[1.15fr_1fr] lg:items-center">
        <div className="animate-reveal">
          <h1 className="display text-hero text-background max-w-[12ch]">
            Find your people. <em>Find your place.</em>
          </h1>
          <p className="mt-6 max-w-md text-body text-background/85">
            Share and find homes within a verified community. Real people,
            fair prices and a little more trust.
          </p>

          {/* Two doors, the same size: nobody here is only a customer. */}
          <div className="mt-9 grid max-w-lg gap-3 sm:grid-cols-2">
            <Door href="#find" kicker="I'm looking" title="Find a home" />
            <Door href="/new" kicker="I have a room or flat" title="Share a home" />
          </div>
          <p className="mt-4 text-sm text-background/75">
            Know roughly what you need?{" "}
            <Link href="/requests/new" className="link text-background">Post a home search</Link>{" "}
            and see the homes that match it.
          </p>
        </div>

        <div className="relative hidden sm:block min-h-[380px] lg:min-h-[460px]" aria-hidden={photos.length === 0}>
          {photos.length >= 2 ? (
            <>
              <Print home={photos[0]} className="absolute right-[6%] top-0 w-[62%] rotate-[3deg]" />
              <Print home={photos[1]} className="absolute left-0 bottom-4 w-[56%] -rotate-[4deg]" />
              <Sticker kind="home" size={168} tilt={-4} animate delay={500}
                       className="absolute right-0 bottom-0 z-[3]" />
            </>
          ) : (
            <Sticker kind="home" size={200} tilt={-4} animate delay={300}
                     className="absolute right-[8%] top-[30%] z-[3]" />
          )}
        </div>
      </div>
    </section>
  );
}

function Door({ href, kicker, title }: { href: string; kicker: string; title: string }) {
  return (
    <Link href={href}
          className="group flex items-end justify-between gap-3 rounded-md border border-background/40 bg-background px-4 py-3.5 text-ink transition-colors hover:border-gold">
      <span>
        <span className="block text-xs text-ink-muted">{kicker}</span>
        <span className="block text-[1.0625rem] font-semibold tracking-[-0.01em]">{title}</span>
      </span>
      <span aria-hidden className="text-petrol transition-transform group-hover:translate-x-0.5">→</span>
    </Link>
  );
}

/** A home photo as a print: white border, snapshot stamp, real listing. */
function Print({ home, className }: { home: ShowcaseHome; className: string }) {
  return (
    <Link href={`/listing/${home.id}`} className={`block bg-white p-2 pb-8 shadow-[0_14px_30px_-16px_rgb(0_0_0/0.55)] ${className}`}>
      <SnapshotPhoto src={photoUrl(home.coverPhotoKey, 800)} date={home.createdAt} className="aspect-[4/5]" eager />
      <span className="mt-2 block truncate px-0.5 text-[0.75rem] text-ink-muted">{home.area}</span>
    </Link>
  );
}

function FindSection() {
  return (
    <section id="find" className="scroll-mt-4 mx-auto max-w-6xl px-4 pt-16 sm:pt-24 grid gap-10 lg:grid-cols-[1fr_1.35fr]">
      <div>
        <h2 className="display text-editorial max-w-[13ch]">Tell us the dates you <em>actually</em> need.</h2>
        <p className="mt-4 max-w-sm text-body text-ink-muted">
          We&apos;ll show what fits, and then what nearly fits. Hosts here are
          often flexible: a near miss is worth a hello.
        </p>
      </div>
      <div>
        <Suspense fallback={<div className="card h-64 animate-pulse" />}>
          <SearchForm />
        </Suspense>
        <p className="mt-3 text-sm text-ink-muted">
          Rather let hosts know what you need?{" "}
          <Link href="/requests/new" className="link text-ink">Post what you&apos;re looking for</Link>
        </p>
      </div>
    </section>
  );
}

function Promise() {
  const items: [string, React.ReactNode][] = [
    ["Verified people.",
      <>Everyone who publishes a home or a search has their ID checked by one of our admins first. Hosts and seekers, same rule.</>],
    ["Fair prices.",
      <>Hosts sign the Fair Rent Pledge: no profit on someone who needs a home. Does a price seem unfair? Report it and we&apos;ll take a look.</>],
    ["Shared homes.",
      <>Rooms, flats and the occasional sofa, offered member to member. You arrange everything directly with each other.</>],
  ];
  return (
    <section className="mx-auto max-w-6xl px-4 pt-24 sm:pt-32">
      <div className="rule-ink pt-6 grid gap-10 md:grid-cols-3">
        {items.map(([h, p]) => (
          <div key={h}>
            <p className="display text-section">{h}</p>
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
    <section className="mx-auto max-w-6xl px-4 pt-24 sm:pt-32">
      <div className="flex items-end justify-between gap-4">
        <h2 className="display text-editorial">Recently <em>shared.</em></h2>
        <Link href="#find" className="btn-tertiary shrink-0">Search by dates</Link>
      </div>
      <div className="mt-8 grid gap-x-4 gap-y-8 grid-cols-2 lg:grid-cols-3">
        {homes.slice(0, 6).map((h) => (
          <Link key={h.id} href={`/listing/${h.id}`} className="group block">
            <SnapshotPhoto src={photoUrl(h.coverPhotoKey, 800)} date={h.createdAt}
                           className="aspect-[4/3] rounded-md" imgClassName="transition-transform duration-500 group-hover:scale-[1.02]" />
            <p className="mt-3 text-title font-semibold tracking-[-0.01em] line-clamp-1">{h.title}</p>
            <p className="mt-0.5 text-sm text-ink-muted">
              {h.area} · <span className="text-ink tabular-nums">
                {h.priceMonthCents ? `${formatMoney(h.priceMonthCents, h.currency)} / month` : `${formatMoney(h.pricePerNightCents, h.currency)} / night`}
              </span>
            </p>
          </Link>
        ))}
      </div>
    </section>
  );
}

function Origin() {
  return (
    <section className="mx-auto max-w-6xl px-4 pt-24 sm:pt-32">
      <div className="relative overflow-hidden rounded-md bg-gold-tint px-6 py-12 sm:px-12 sm:py-16">
        <div className="absolute right-6 top-6 hidden lg:block"><Sticker kind="beginning" size={150} tilt={4} /></div>
        <div className="relative grid gap-8 md:grid-cols-[auto_1fr] md:items-end">
          <p className="display text-[clamp(4rem,3rem+6vw,8.5rem)] leading-[0.85] tracking-[-0.03em] text-petrol">17,000</p>
          <div className="max-w-md md:pb-3">
            <p className="display text-[1.625rem] leading-tight">people, <em>one group chat.</em></p>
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
    <section className="mx-auto max-w-6xl px-4 pt-24 sm:pt-32 grid gap-10 lg:grid-cols-[1fr_1.35fr]">
      <div>
        <h2 className="display text-editorial max-w-[12ch]">Have a home <em>to share?</em></h2>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link href="/new" className="btn btn-primary">Share a home</Link>
          <Link href="/requests/new" className="btn btn-secondary">Introduce yourself</Link>
        </div>
      </div>
      <ol className="grid gap-6 sm:grid-cols-3">
        {steps.map(([h, p], i) => (
          <li key={h} className="border-t border-line pt-4">
            <span className="retro text-[1.375rem] text-petrol">{String(i + 1).padStart(2, "0")}</span>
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
    <section className="mx-auto max-w-6xl px-4 pt-24 sm:pt-32">
      <div className="surface-petrol grain on-petrol relative overflow-hidden rounded-md">
        <SunRays className="absolute -right-[12%] -bottom-[95%] w-[55%] text-gold/80" />
        <div className="relative z-[2] grid gap-10 px-6 py-12 sm:px-12 sm:py-14 md:grid-cols-[1fr_auto] md:items-center">
          <div>
            <p className="retro text-retro text-gold">THE FIRST PRIDE · 001—100</p>
            <h2 className="display text-editorial mt-3 text-background max-w-[14ch]">100 hosts. <em>One new beginning.</em></h2>
            <p className="mt-4 max-w-md text-background/85">
              The first hundred hosts get three months free. Help shape a
              community before it has a shape.
            </p>
            <Link href="/first-pride" className="btn btn-gold mt-6">Become one of the first</Link>
          </div>
          <div className="relative z-[3] w-full max-w-[340px] md:w-[340px]">
            <FirstPrideCard number={27} />
          </div>
        </div>
      </div>
    </section>
  );
}
