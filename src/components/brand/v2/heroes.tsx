/**
 * Iteration 02: three homepage hero concepts, for comparison in
 * /brand-lab/02. None of them is wired to the live homepage yet.
 *
 * Every concept keeps two equal entry points: Find a home (#find on the
 * homepage) and Share a home (/new). Sample photos and sample notes are
 * labelled as such; none of them is a listing.
 */
import Link from "next/link";
import { SAMPLE_PHOTOS as P, type SamplePhoto } from "@/lib/sample-photos";
import { SunRays } from "@/components/brand/sun-rays";
import { Sticker } from "@/components/brand/sticker";
import { LionMark } from "@/components/brand/lion-mark";
import { Snapshot, SampleImg, Annotation, Tape, Pin, PixelIcon, RegNo, SampleTag } from "./analog";

const FIND = "/#find";
const SHARE = "/new";
const d = (s: string) => new Date(`${s}T12:00:00Z`);

/* ── A · The Human Home ──────────────────────────────────────────────── */

export function HeroHumanHome() {
  return (
    <section className="surface-petrol grain on-petrol relative overflow-hidden">
      <div className="relative z-[2] mx-auto grid max-w-6xl gap-12 px-4 pt-12 pb-16 sm:pt-16 sm:pb-20 lg:grid-cols-[1fr_1.05fr] lg:items-center">
        <div>
          <p className="retro text-[1.125rem] leading-none text-gold">ROOMS · FLATS · SUBLETS · BERLIN</p>
          <h1 className="mt-7 text-background">
            <span className="campaign block text-[clamp(2.25rem,6.4vw,4.5rem)]">Homes with</span>
            <span className="display-black -mt-[0.06em] block text-[clamp(4.25rem,15vw,9.5rem)] leading-[0.8] text-gold">people</span>
            <span className="campaign block pt-[0.42em] text-[clamp(2.25rem,6.4vw,4.5rem)]">in them.</span>
          </h1>
          <p className="mt-7 max-w-[34ch] text-body text-background/85">
            Every room on SimbaCasa comes with the person who lives there.
            Approved members, verified hosts, a real person behind every post.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href={FIND} className="btn btn-gold min-w-40">Find a home</Link>
            <Link href={SHARE} className="btn btn-ghost-light min-w-40">Share a home</Link>
          </div>
        </div>

        {/* Photos: a pile of prints on a table. The big sun sits behind
            them and is cropped by the section, so it never meets text. */}
        <div className="relative mx-auto w-full max-w-[520px]">
        <div className="relative aspect-[1/1.02] w-full">
          <SunRays className="absolute -right-[38%] top-[8%] w-[118%] text-gold/95" />
          <Snapshot photo={P.pizza} date={d("2026-11-14")} tilt={-3} eager
                    className="absolute left-0 top-[2%] z-[2] w-[64%]" aspect="aspect-[4/3.4]" />
          <Snapshot photo={P.door} date={d("2026-10-02")} tilt={4}
                    className="absolute right-[2%] top-[34%] z-[3] w-[44%]" aspect="aspect-[3/4]" />
          <Snapshot photo={P.reading} date={d("2026-09-21")} tilt={-6}
                    className="absolute bottom-[2%] left-[10%] z-[4] w-[38%]" aspect="aspect-square" />
        </div>
          <Annotation arrow="up-left" className="relative z-[5] -mt-2 ml-[50%] hidden text-gold-tint sm:inline-flex">
            Sundays, mostly
          </Annotation>
        </div>
      </div>
    </section>
  );
}

/* ── B · The Digital Noticeboard ─────────────────────────────────────── */

export function HeroNoticeboard() {
  return (
    <section className="graph-paper relative overflow-hidden border-y border-line">
      <div className="relative mx-auto max-w-6xl px-4 pt-10 pb-14 sm:pt-14 sm:pb-20">
        <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-5">
          <h1>
            <span className="retro block text-[1.125rem] leading-none text-petrol">SIMBACASA/BOARD · BERLIN</span>
            <span className="display-black mt-4 block text-[clamp(3.25rem,9vw,6.75rem)] leading-[0.84] text-ink">One board.</span>
            <span className="campaign block text-[clamp(2.25rem,6vw,4.5rem)] text-petrol">Two sides.</span>
          </h1>
          <p className="max-w-[36ch] pb-1 text-body text-ink-muted">
            Homes on offer on one side, people looking on the other. The same
            size of note, the same pin, the same welcome.
          </p>
        </div>

        <div className="relative mt-10 grid gap-x-12 gap-y-12 md:grid-cols-2">
          {/* Offers */}
          <div>
            <ColumnHead icon="house" title="Homes on offer" />
            <div className="mt-5 grid gap-6 sm:grid-cols-2 md:grid-cols-1 lg:grid-cols-2">
              <OfferNote photo={P.door} tilt={-1.2} title="Room in a plant-filled Altbau"
                         meta="Neukölln · 1 Feb to 30 Apr" price="€620 / month" date={d("2026-11-28")} />
              <OfferNote photo={P.shelf} tilt={1.4} title="Whole flat while I'm away"
                         meta="Wedding · 3 to 24 Mar" price="€45 / night" date={d("2026-12-01")} sticker />
            </div>
            <Link href={FIND} className="btn btn-primary mt-7 w-full sm:w-auto">Find a home</Link>
          </div>

          {/* Searches */}
          <div>
            <ColumnHead icon="hello" title="People looking" />
            <div className="mt-5 grid gap-6 sm:grid-cols-2 md:grid-cols-1 lg:grid-cols-2">
              <SearchNote initials="LY" name="Leyla" tilt={1} where="Neukölln or Kreuzberg" when="From February, 3 months"
                          text="Moving for a job at a bakery. Early riser, quiet evenings, good with cats." />
              <SearchNote initials="JM" name="Jonas" tilt={-1.6} where="Anywhere on the Ringbahn" when="March, 2 to 4 weeks"
                          text="Between flats after a renovation. Happy with a sofa bed and a key." />
            </div>
            <Link href={SHARE} className="btn btn-secondary mt-7 w-full sm:w-auto">Share a home</Link>
          </div>

          <Annotation arrow="down-left" className="absolute -top-12 left-[47%] hidden text-petrol lg:inline-flex">
            same size, on purpose
          </Annotation>
        </div>
      </div>
    </section>
  );
}

function ColumnHead({ icon, title }: { icon: "house" | "hello"; title: string }) {
  return (
    <div className="flex items-center gap-2.5 border-b-[1.5px] border-ink pb-2">
      <PixelIcon name={icon} size={18} className="text-petrol" />
      <h2 className="kicker text-ink">{title}</h2>
      <SampleTag className="ml-auto">Sample notes</SampleTag>
    </div>
  );
}

function OfferNote({ photo, title, meta, price, tilt, date, sticker }: {
  photo: SamplePhoto; title: string; meta: string; price: string; tilt: number; date: Date; sticker?: boolean;
}) {
  return (
    <article className="relative bg-surface p-2 pb-3 shadow-[0_10px_18px_-14px_rgb(16_38_36/0.6)]" style={{ transform: `rotate(${tilt}deg)` }}>
      <Pin className="-top-1.5 left-1/2 z-[2] -translate-x-1/2" />
      <div className="relative">
        <SampleImg photo={photo} className="aspect-[4/3]" />
        <span className="retro absolute right-2 bottom-1.5 text-[1.125rem] leading-none text-gold"
              style={{ textShadow: "0 0 4px rgb(255 110 0 / 0.6)" }} aria-hidden>
          &apos;{String(date.getUTCFullYear()).slice(2)} {String(date.getUTCMonth() + 1).padStart(2, "0")} {String(date.getUTCDate()).padStart(2, "0")}
        </span>
      </div>
      <h3 className="mt-3 px-1 text-[0.9375rem] font-semibold leading-snug">{title}</h3>
      <p className="px-1 text-meta text-ink-muted">{meta}</p>
      <p className="mt-1.5 px-1 text-[0.875rem] font-semibold text-petrol">{price}</p>
      {sticker && <div className="absolute -right-4 -bottom-5 z-[3] hidden sm:block"><Sticker kind="fair" size={84} tilt={8} /></div>}
    </article>
  );
}

function SearchNote({ initials, name, where, when, text, tilt }: {
  initials: string; name: string; where: string; when: string; text: string; tilt: number;
}) {
  return (
    <article className="relative bg-surface px-4 pt-5 pb-4 shadow-[0_10px_18px_-14px_rgb(16_38_36/0.6)]"
             style={{ transform: `rotate(${tilt}deg)`,
                      backgroundImage: "repeating-linear-gradient(180deg, transparent 0 25px, var(--color-petrol-tint) 25px 26px)",
                      backgroundPositionY: 52 }}>
      <Tape className="-top-2.5 left-6" tilt={-5} />
      <div className="flex items-center gap-3">
        <span className="grid size-10 place-items-center rounded-full bg-petrol text-[0.8125rem] font-semibold text-background">{initials}</span>
        <div>
          <p className="text-[0.9375rem] font-semibold leading-tight">{name} is looking</p>
          <p className="text-meta text-ink-muted">{when}</p>
        </div>
      </div>
      <p className="display mt-3 text-[1.0625rem] leading-[1.55]">“{text}”</p>
      <p className="mt-2 text-meta font-medium text-petrol">{where}</p>
    </article>
  );
}

/* ── C · The Bold Community ──────────────────────────────────────────── */

export function HeroBoldCommunity() {
  return (
    <section className="relative overflow-hidden bg-background">
      {/* The sun panel: on phones a band above the words, on desktop a
          column bleeding off the right edge. Either way, never under text. */}
      <div className="surface-petrol grain relative h-40 overflow-hidden sm:h-52 lg:absolute lg:inset-y-0 lg:right-0 lg:h-auto lg:w-[34%]">
        <SunRays className="absolute left-1/2 top-[18%] w-[150%] -translate-x-1/2 text-gold sm:w-[110%] lg:-left-[55%] lg:top-auto lg:-bottom-[22%] lg:w-[175%] lg:translate-x-0" />
        <RegNo className="absolute right-4 top-4 z-[2] text-gold">SC-BLN</RegNo>
      </div>

      <div className="relative mx-auto max-w-6xl">
        <div className="px-4 pt-10 pb-12 sm:pt-14 lg:w-[68%] lg:pt-20 lg:pb-16 lg:pr-8">
          <p className="flex items-center gap-2 text-meta font-semibold tracking-[0.14em] text-ink-muted uppercase">
            <LionMark size={20} className="text-petrol" /> A Berlin housing community
          </p>
          <h1 className="mt-6 text-ink">
            <span className="campaign block text-[clamp(3.5rem,18vw,9.5rem)] uppercase">Rooms</span>
            <span className="campaign block text-[clamp(3.5rem,18vw,9.5rem)] uppercase">between</span>
            <span className="display-black block -mt-[0.02em] text-[clamp(4rem,20vw,11rem)] leading-[0.86] text-petrol"
                  style={{ fontStyle: "italic" }}>friends.</span>
          </h1>
          <p className="mt-8 max-w-[38ch] text-body text-ink-muted">
            It started as a group chat. It still works like one: people with
            a room or a flat to share and people who need one.
          </p>
        </div>
      </div>

      {/* Two doors, full width, identical. */}
      <div className="relative z-[2] border-y-[1.5px] border-ink bg-background">
        <div className="mx-auto grid max-w-6xl sm:grid-cols-2">
          <BigDoor href={FIND} n="01" title="Find a home" sub="Rooms and flats from members." />
          <BigDoor href={SHARE} n="02" title="Share a home" sub="A room, a flat, a few weeks." border />
        </div>
      </div>
    </section>
  );
}

function BigDoor({ href, n, title, sub, border }: { href: string; n: string; title: string; sub: string; border?: boolean }) {
  return (
    <Link href={href}
          className={`group flex items-end justify-between gap-4 px-4 py-6 transition-colors hover:bg-petrol hover:text-background sm:px-6 sm:py-8 ${border ? "border-t-[1.5px] border-ink sm:border-t-0 sm:border-l-[1.5px]" : ""}`}>
      <span>
        <span className="retro block text-[1rem] leading-none text-petrol group-hover:text-gold">{n}</span>
        <span className="campaign mt-2 block text-[clamp(1.75rem,4vw,2.75rem)]">{title}</span>
        <span className="mt-1.5 block text-[0.875rem] text-ink-muted group-hover:text-background/80">{sub}</span>
      </span>
      <span aria-hidden className="campaign text-[2.5rem] leading-none transition-transform group-hover:translate-x-1">→</span>
    </Link>
  );
}
