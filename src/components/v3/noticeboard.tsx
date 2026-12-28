import { IllustratedHomeOffer } from "@/components/illustrated-home-offer";
import { formatAdvertisedPrice } from "@/lib/accommodation-cost";
import { ListingPhotograph } from "@/components/listing-photograph";
import { coverPosition } from "@/lib/property-details";
import { homeTypeCopy } from "@/lib/home-type-copy";
import { explorePublishingCopy } from "@/lib/explore-copy";
/**
 * The community noticeboard, V3. Two sides with equal weight: homes on
 * offer and people looking.
 *
 * Truthful by construction:
 * - Offers come from real published listings (public basics only).
 * - Home searches are private today (only their author sees them), so the
 *   live board never shows anyone's search. That side explains what a
 *   search does and invites you to post one. A labelled demo with sample
 *   searches lives in the Brand Lab only (`demo`).
 */
import Link from "next/link";
import type { ShowcaseHome } from "@/lib/showcase";
import { photoUrl } from "@/lib/photos";
import { formatMoney } from "@/lib/pricing";
import { LionMark } from "@/components/brand/lion-mark";
import { PixelLion } from "@/components/brand/pixel-lion";
import { DateStamp, formatStamp } from "@/components/brand/snapshot";
import { SAMPLES, Tape, TapeLabel, SampleSlip, Icon, RetroDialog } from "./kit";

export type DemoPost =
  | { kind: "offer"; src: string; alt: string; title: string; sub: string; meta: [string, string]; date: Date }
  | { kind: "search"; src: string; alt: string; title: string; sub: string; meta: [string, string]; date: Date };

export function Noticeboard({ homes, demo, issue = new Date() }: {
  homes: ShowcaseHome[];
  /** Brand Lab only: labelled sample posts in place of live data. */
  demo?: { offers: DemoPost[]; searches: DemoPost[] };
  issue?: Date;
}) {
  return (
    <div className="v3-board relative rounded-t-[28px] px-4 pt-8 pb-10 sm:px-6 lg:rounded-[18px] lg:px-8 lg:pt-7">
      {/* Phone header: tape label, plain heading, verified pill. */}
      <div className="lg:hidden">
        <TapeLabel className="!text-[1.375rem]" tilt={-4}>The noticeboard</TapeLabel>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-[1.625rem] font-bold leading-tight tracking-[-0.02em] text-ink">Latest from the community</h2>
          <span className="retro inline-flex items-center gap-1.5 rounded-full border-[1.5px] border-petrol px-3 py-1 text-[1rem] leading-none text-petrol">
            <Icon name="people" className="size-4" /> VERIFIED COMMUNITY
          </span>
        </div>
      </div>

      {/* Desktop header: a printed masthead. */}
      <div className="hidden items-center gap-6 border-b-[1.5px] border-ink/70 pb-4 lg:flex">
        <LionMark size={58} className="text-ink" />
        <h2 className="retro text-[1.75rem] leading-[1.05] tracking-[0.03em] text-ink">
          THE SIMBACASA<br />COMMUNITY NOTICEBOARD
        </h2>
        <span aria-hidden className="mx-4 h-12 w-px bg-ink/50" />
        <p className="retro text-[1.75rem] tracking-[0.04em] text-ink">
          ONE COMMUNITY. <mark className="bg-gold px-1.5 text-ink">TWO SIDES.</mark>
        </p>
        <p className="retro ml-auto text-right text-[1.125rem] leading-none text-ink-muted">
          ISSUE <span className="text-[1.625rem] text-ink">{formatStamp(issue)}</span>
        </p>
      </div>

      <div className="mt-6 grid gap-5 md:grid-cols-2 lg:gap-6">
        <Side label="Homes available" link={demo ? null : { href: "/#find", text: "Search all homes" }}>
          {demo ? demo.offers.map((p, i) => <DemoCard key={i} post={p} />)
            : homes.length > 0 ? homes.slice(0, 2).map((h, i) => <OfferCard key={h.id} home={h} className={i > 0 ? "hidden md:grid" : ""} />)
            : <EmptyOffers />}
        </Side>
        <Side label="People looking" link={demo ? null : { href: "/requests/new", text: explorePublishingCopy.en.search }}>
          {demo ? demo.searches.map((p, i) => <DemoCard key={i} post={p} />) : <SearchInvite />}
        </Side>
      </div>

      {demo && <p className="mt-5 text-[0.8125rem] italic text-ink-muted">Sample listings and searches for design preview only.</p>}
    </div>
  );
}

function Side({ label, link, children }: { label: string; link: { href: string; text: string } | null; children: React.ReactNode }) {
  return (
    <section className="v3-board-card rounded-[10px] p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <TapeLabel as="h3">{label}</TapeLabel>
        {link && (
          <Link href={link.href} className="retro inline-flex min-h-11 items-center gap-1.5 text-[1.125rem] tracking-[0.04em] text-ink hover:text-petrol">
            <Icon name="arrow" className="size-4" /> {link.text.toUpperCase()}
          </Link>
        )}
      </div>
      <div className="mt-4 grid gap-4">{children}</div>
    </section>
  );
}

/** A real listing, as a pinned print plus the facts. No filters on the photo. */
function OfferCard({ home, className = "" }: { home: ShowcaseHome; className?: string }) {
  const price = formatAdvertisedPrice(home, home.currency);
  return (
    <Link href={`/listing/${home.id}`} className={`group grid grid-cols-[38%_1fr] items-center gap-4 rounded-md p-1 hover:bg-white/60 ${className}`}>
      <span className="v3-print block p-1.5">
        <span className="relative block aspect-[4/3] overflow-hidden bg-petrol-tint">
          {home.coverPhotoKey ? <ListingPhotograph src={photoUrl(home.coverPhotoKey, 800)} position={coverPosition(home.coverFraming)} className="block size-full object-cover" /> : <IllustratedHomeOffer city={home.city} country={home.country} />}
          <DateStamp date={home.createdAt} className="absolute right-1.5 bottom-1 !text-[1rem]" />
        </span>
      </span>
      <span className="min-w-0">
        <span className="block text-[0.75rem] font-semibold tracking-[0.1em] text-petrol uppercase">Offer</span>
        <span className="public-card-title mt-0.5 block text-ink group-hover:underline">{home.title}</span>
        <span className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-[0.875rem] text-ink-muted">
          <span className="inline-flex items-center gap-1.5"><Icon name="pin" className="size-4" />{home.area}</span>
          <span className="inline-flex items-center gap-1.5"><Icon name="room" className="size-4" />{homeTypeCopy.en.options[home.roomType]}</span>
          <span className="font-medium text-ink tabular-nums">{price}</span>
        </span>
      </span>
    </Link>
  );
}

/**
 * The board before the first homes arrive. Welcoming, not abandoned: it says
 * plainly that the board is new and the community isn't, and invites the
 * first pin. No invented counts or sample posts.
 */
export function EmptyOffers() {
  return (
    <div className="relative rotate-[-0.6deg] rounded-[3px] bg-[#FFFDF8] px-5 pt-7 pb-5 shadow-[0_1px_0_rgb(16_38_36/0.08),0_10px_22px_-16px_rgb(16_38_36/0.5)]">
      <Tape className="-top-3 left-1/2 -translate-x-1/2 rotate-[2deg]" width="w-20" />
      <div className="grid grid-cols-[auto_1fr] items-start gap-4">
        <PixelLion size={44} className="mt-1 text-petrol" />
        <div>
          <p className="retro text-[1rem] leading-none tracking-[0.08em] text-petrol">NEW BOARD, SAME NEIGHBOURS</p>
          <p className="mt-2 text-[1.0625rem] font-semibold leading-snug text-ink">
            We&apos;ve just moved in from the Telegram group. The first homes go up here soon.
          </p>
          <p className="mt-1.5 text-[0.875rem] leading-snug text-ink-muted">
            Have a home or room coming free? Be one of the first to pin it up.
          </p>
          <Link href="/new" className="retro mt-3 inline-flex min-h-11 items-center gap-1.5 text-[1.125rem] tracking-[0.04em] text-ink hover:text-petrol">
            <Icon name="arrow" className="size-4" /> SHARE A HOME
          </Link>
        </div>
      </div>
    </div>
  );
}

/**
 * The seekers' side on the live board. Searches are private, so this says
 * what posting one does today rather than showing anyone's.
 */
function SearchInvite() {
  return (
    <Link href="/requests/new" className="group grid grid-cols-[38%_1fr] items-center gap-4 rounded-md p-1 hover:bg-white/60">
      <span className="v3-print block p-1.5">
        <span className="relative grid aspect-[4/3] place-items-center overflow-hidden bg-petrol text-gold">
          <PixelLion size={56} className="mt-3 w-[44%] h-auto" />
          <span className="retro absolute left-2 top-1 text-[0.875rem] leading-none text-background/80">YOUR SEARCH</span>
        </span>
      </span>
      <span className="min-w-0">
        <span className="block text-[0.75rem] font-semibold tracking-[0.1em] text-petrol uppercase">Search</span>
        <span className="public-card-title mt-0.5 block text-ink group-hover:underline">
          Say what you&apos;re looking for
        </span>
        <span className="mt-1.5 block text-[0.875rem] leading-snug text-ink-muted">
          Dates, budget, area. We keep it and show you every home that fits.
          {" "}Searches are private: only you see yours.
        </span>
      </span>
    </Link>
  );
}

/** Brand Lab demo card: a sample post, clearly labelled. */
function DemoCard({ post }: { post: DemoPost }) {
  return (
    <div className="grid grid-cols-[38%_1fr] items-center gap-4 p-1">
      <span className="v3-print relative block p-1.5">
        <span className="relative block aspect-[4/3] overflow-hidden bg-petrol-tint">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={post.src} alt={post.alt} loading="lazy" className="absolute inset-0 size-full object-cover text-transparent" />
        </span>
        <SampleSlip className="left-2 -bottom-2" />
      </span>
      <span className="min-w-0">
        <span className="block text-[0.75rem] font-semibold tracking-[0.1em] text-petrol uppercase">{post.kind === "offer" ? "Offer" : "Search"}</span>
        <span className="mt-0.5 block text-[1.0625rem] font-semibold leading-snug tracking-[-0.01em] text-ink sm:text-[1.1875rem]">{post.title}<br /><span className="font-medium">{post.sub}</span></span>
        <span className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-[0.875rem] text-ink-muted">
          <span className="retro inline-flex items-center gap-1.5 text-[1rem]"><Icon name={post.kind === "offer" ? "room" : "person"} className="size-4" />{post.meta[0]}</span>
          <span className="retro inline-flex items-center gap-1.5 text-[1rem]"><Icon name={post.kind === "offer" ? "people" : "calendar"} className="size-4" />{post.meta[1]}</span>
        </span>
      </span>
    </div>
  );
}

/** Sample posts for the Brand Lab demo. */
export const DEMO_POSTS: { offers: DemoPost[]; searches: DemoPost[] } = {
  offers: [
    { kind: "offer", src: SAMPLES.windowLight.src, alt: SAMPLES.windowLight.alt, title: "Room in Neukölln", sub: "in a lovely 3-person WG", meta: ["1 room", "3 people"], date: new Date("2026-11-21T12:00:00Z") },
  ],
  searches: [
    { kind: "search", src: SAMPLES.portraitStreet.src, alt: SAMPLES.portraitStreet.alt, title: "Looking for a room", sub: "from March onwards", meta: ["1 person", "from Mar 1"], date: new Date("2026-11-21T12:00:00Z") },
  ],
};

/**
 * The decorative "about" window beside the board on desktop. It describes
 * SimbaCasa, never the visitor; it has no buttons and blocks nothing.
 */
export function AboutWindow({ className = "" }: { className?: string }) {
  return (
    <RetroDialog title="SimbaCasa.exe" className={className}>
      A verified<br />home-sharing<br />community<br />in Berlin.
    </RetroDialog>
  );
}
