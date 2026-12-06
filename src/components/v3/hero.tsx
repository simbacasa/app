/**
 * The V3 homepage hero, after the approved references:
 * - Desktop (lg+): petrol header, cream canvas, headline left, photo
 *   collage right, two big actions, trust row.
 * - Phones and tablets: petrol hero, ivory and gold headline, compact
 *   collage, two equal actions early in the viewport, the signature line.
 *
 * The collage photos are licensed samples, labelled as such. No dialog,
 * no claim about the visitor: the retro "verification complete" window
 * from the reference appears only after a real verification (/verify).
 */
import Link from "next/link";
import { SunRays } from "@/components/brand/sun-rays";
import { SAMPLES, Print, Swash, GoldSeal, PaperNote, TrustRow, Arrow } from "./kit";

const SAMPLE_DATE = new Date("2026-11-21T12:00:00Z");

export function HomeHero() {
  return (
    <section className="relative isolate overflow-hidden">
      {/* Two grounds: petrol below lg, cream canvas from lg. */}
      <div aria-hidden className="v3-petrol absolute inset-0 -z-10 lg:hidden" />
      <div aria-hidden className="v3-canvas absolute inset-0 -z-10 hidden lg:block" />

      <div className="mx-auto grid max-w-7xl gap-8 px-4 pt-8 pb-12 sm:px-6 sm:pt-10 lg:grid-cols-[minmax(0,1.08fr)_minmax(0,1fr)] lg:gap-8 lg:pt-14 lg:pb-14">
        <div className="relative z-[2] lg:pt-6">
          <p className="retro hidden text-[1.25rem] tracking-[0.08em] text-ink lg:block">
            BERLIN <span className="mx-2">/</span> ROOMS <span className="mx-2">/</span> FLATSHARES <span className="mx-2">/</span> SUBLETS
          </p>

          <h1 className="v3-hero-title mt-1 lg:mt-7">
            <span className="block text-background lg:text-ink">Find your people.</span>
            <span className="block italic text-gold lg:text-ink">
              Find your <span className="relative inline-block">place.<Swash className="hidden lg:block" /></span>
            </span>
          </h1>

          {/* Phones: the plain-language line first. Desktop: the signature. */}
          <p className="mt-5 max-w-[30ch] text-[1.0625rem] leading-relaxed text-background/90 lg:hidden">
            Berlin&apos;s verified community for rooms, flatshares and sublets.
            Real people, a fair-price pledge and more trust.
          </p>
          <p className="display mt-7 hidden text-[clamp(1.75rem,1.2rem+1.1vw,2.375rem)] font-light italic text-ink lg:block">
            Feeling home, wherever you go.
          </p>

          {/* Desktop actions and trust row. */}
          <div className="mt-9 hidden max-w-[38rem] grid-cols-2 gap-5 lg:grid">
            <Link href="/#find" className="v3-action v3-action-petrol">Find a home <Arrow className="v3-action-arrow" /></Link>
            <Link href="/new" className="v3-action v3-action-outline">Share a home <Arrow className="v3-action-arrow" /></Link>
          </div>
          <TrustRow className="mt-10 hidden text-ink lg:flex" />
        </div>

        <MobileCollage />
        <DesktopCollage />

        {/* Phone actions: right under the photos, side by side, equal. */}
        <div className="relative z-[2] grid grid-cols-2 gap-3 sm:gap-4 lg:hidden">
          <Link href="/#find" className="v3-action v3-action-gold !px-4">Find a home <Arrow className="v3-action-arrow" /></Link>
          <Link href="/new" className="v3-action v3-action-cream !px-4">Share a home <Arrow className="v3-action-arrow" /></Link>
        </div>
        <p className="display -mt-1 text-center text-[clamp(1.5rem,6vw,2rem)] italic text-background lg:hidden">
          Feeling <span className="relative inline-block">home,<Swash /></span> wherever you go.
        </p>
      </div>
    </section>
  );
}

function MobileCollage() {
  return (
    <div className="relative mx-auto aspect-[1/0.86] w-full max-w-[560px] lg:hidden">
      <SunRays className="pointer-events-none absolute -right-[4%] -top-[10%] w-[40%] text-gold"
               only={(i) => i <= 3 || i >= 18} />
      <Print src={SAMPLES.livingPlants.src} alt={SAMPLES.livingPlants.alt}
             date={SAMPLE_DATE} dateLabel="Sample photo" tilt={4}
             className="absolute right-[1%] top-[6%] z-[1] w-[52%]" aspect="aspect-[4/3.3]" />
      <Print src={SAMPLES.dinner.src} alt={SAMPLES.dinner.alt} date={SAMPLE_DATE} dateLabel="Sample photo"
             tilt={-4} tape="top" eager className="absolute left-[1%] top-[24%] z-[2] w-[64%]" aspect="aspect-[4/3.1]" />
      <p className="absolute bottom-0 right-1 text-[0.6875rem] text-background/65">Sample photos, not members</p>
    </div>
  );
}

function DesktopCollage() {
  return (
    <div className="relative hidden aspect-[1/0.88] w-full lg:block">
      <Print src={SAMPLES.tvTower.src} alt={SAMPLES.tvTower.alt} tilt={4}
             className="absolute right-0 top-[20%] z-[1] w-[29%]" aspect="aspect-[3/5]" edge="p-[5%]" />
      <Print src={SAMPLES.dinner.src} alt={SAMPLES.dinner.alt} date={SAMPLE_DATE} dateLabel="Sample photo"
             tilt={-3} tape="top-left" eager className="absolute left-[2%] top-0 z-[2] w-[76%]" aspect="aspect-[4/3]" />
      <Print src={SAMPLES.shelf.src} alt={SAMPLES.shelf.alt} tilt={-5}
             className="absolute bottom-[10%] left-[8%] z-[1] w-[22%]" aspect="aspect-[3/4]" edge="p-[5%]" />
      <Print src={SAMPLES.livingPlants.src} alt={SAMPLES.livingPlants.alt} date={SAMPLE_DATE} dateLabel="Sample photo"
             tilt={-2} className="absolute bottom-0 left-[22%] z-[3] w-[54%]" aspect="aspect-[4/2.7]" />
      <GoldSeal size={150} className="absolute right-[3%] -top-[2%] z-[4]" tilt={-12} />
      <PaperNote className="absolute bottom-[14%] right-[4%] z-[4]" tilt={-7}>Berlin <span aria-hidden>♡</span></PaperNote>
      <p className="absolute -bottom-6 right-0 text-[0.75rem] text-ink-muted">Licensed sample photos, not SimbaCasa members.</p>
    </div>
  );
}
