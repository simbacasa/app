import Link from "next/link";
import { SunRays, RayLines } from "@/components/brand/sun-rays";
import { PrideTicket, PridePass } from "@/components/v3/pride";
import { Print, SAMPLES, TapeLabel, Arrow, PaperNote } from "@/components/v3/kit";

export const metadata = {
  title: "The First Pride · SimbaCasa",
  description: "100 hosts. One new beginning. The first hundred hosts on SimbaCasa are planned to get three months free.",
};

/**
 * The First Pride: launch campaign landing page, V3.
 *
 * The offer (first 100 hosts, three months free) comes from the brand brief
 * and is still marked "planned". Numbering and the analogue pass are design
 * proposals: nothing in the data marks founding hosts yet, so this page shows
 * no counts, no claimed numbers and no live serials.
 */
export default function FirstPridePage() {
  return (
    <>
      {/* Campaign hero: the most expressive surface on the site. */}
      <section className="v3-petrol on-petrol relative isolate overflow-hidden">
        <RayLines className="pointer-events-none absolute -right-1/4 top-1/2 -z-10 w-[110%] -translate-y-1/2 text-background/[0.07]" />
        <SunRays className="pointer-events-none absolute -bottom-[60%] -right-[14%] -z-10 w-[min(760px,110vw)] text-gold/90 motion-safe:animate-rays" />
        <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 pt-12 pb-20 sm:px-6 sm:pt-16 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:pb-28">
          <div>
            <p className="retro text-[1.125rem] tracking-[0.08em] text-gold sm:text-[1.375rem]">THE FIRST PRIDE <span className="mx-1.5">·</span> 001—100 <span className="mx-1.5">·</span> BERLIN</p>
            <h1 className="v3-title mt-4 text-[clamp(3rem,1.6rem+6vw,6.25rem)] leading-[0.92] text-background">
              100 hosts.<br /><span className="italic text-gold">One new beginning.</span>
            </h1>
            <p className="mt-6 max-w-[36ch] text-[1.0625rem] leading-relaxed text-background/85">
              SimbaCasa is a community of about 17,000 people, now moving to its
              own platform. The first hundred hosts to share a home here are
              planned to get three months of membership free.
            </p>
            <div className="mt-8 grid max-w-lg gap-3 sm:grid-cols-2">
              <Link href="/new" className="v3-action v3-action-gold">Share your home <Arrow className="v3-action-arrow" /></Link>
              <Link href="#how" className="v3-action v3-action-cream">How it works <Arrow className="v3-action-arrow" /></Link>
            </div>
          </div>
          <div className="relative">
            <PrideTicket notchBg="var(--color-petrol)" className="mx-auto -rotate-3" />
          </div>
        </div>
      </section>

      {/* Why: a story, a print, a note. */}
      <section className="mx-auto grid max-w-6xl gap-12 px-4 pt-20 sm:px-6 sm:pt-28 lg:grid-cols-2 lg:items-center">
        <div>
          <h2 className="v3-title text-[clamp(2rem,1.4rem+2.4vw,3.25rem)]">An old community, a new chapter.</h2>
          <p className="mt-4 max-w-md text-[1.0625rem] leading-relaxed text-ink-muted">
            We&apos;re not starting from scratch. For years, people in our
            Telegram group have been finding rooms, sublets and flatmates through
            each other. What&apos;s new is this platform. The First Pride
            celebrates the first hundred hosts who open their door on it, and
            who help shape how it works while it&apos;s still early.
          </p>
        </div>
        <div className="relative mx-auto w-full max-w-[460px]">
          <Print src={SAMPLES.familyTable.src} alt={SAMPLES.familyTable.alt} tilt={2.5} tape="top" className="w-full" />
          <PaperNote className="absolute -bottom-6 -left-4 sm:-left-10" tilt={-5}>Room for one more.</PaperNote>
          <p className="mt-10 text-right text-[0.75rem] text-ink-muted">Sample photo, not a member.</p>
        </div>
      </section>

      {/* How: three steps. */}
      <section id="how" className="mx-auto max-w-6xl scroll-mt-6 px-4 pt-20 sm:px-6 sm:pt-28">
        <div className="grid gap-10 border-t-2 border-ink pt-8 md:grid-cols-3">
          {[
            ["Share a home", "A room, a flat, a few weeks or a few months. Post it on SimbaCasa."],
            ["Verify once", "Like everyone who posts, you'll have your ID checked by an admin."],
            ["Three months on us", "If you're among the first 100 hosts, your membership is planned to start with three free months."],
          ].map(([h, p], i) => (
            <div key={h}>
              <span className="retro text-[1.75rem] leading-none text-petrol">{String(i + 1).padStart(2, "0")}</span>
              <p className="mt-2 text-[1.25rem] font-semibold">{h}</p>
              <p className="mt-1.5 text-[0.9375rem] leading-relaxed text-ink-muted">{p}</p>
            </div>
          ))}
        </div>
      </section>

      {/* One hundred places: a printed sheet, none claimed. */}
      <section className="mx-auto max-w-6xl px-4 pt-20 sm:px-6 sm:pt-28">
        <div className="v3-board relative rounded-md px-4 pt-12 pb-8 sm:px-8">
          <TapeLabel as="h2" className="absolute -top-4 left-5 sm:left-8">One hundred places</TapeLabel>
          <p className="max-w-lg text-[0.9375rem] text-ink-muted">
            A proposal: each founding host gets their own number, printed on
            their ticket. Nothing is claimed yet, and numbering is still to be
            decided.
          </p>
          <ol className="mt-6 grid grid-cols-5 gap-px overflow-hidden rounded-sm border border-line bg-line sm:grid-cols-10" aria-label="Numbers 001 to 100, none claimed">
            {Array.from({ length: 100 }, (_, i) => (
              <li key={i} className="retro grid aspect-[1.4/1] place-items-center bg-[#fffdf8] text-[1.125rem] text-ink-muted sm:aspect-[1.8/1] sm:text-[1.25rem]">
                {String(i + 1).padStart(3, "0")}
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* The pass: proposed recognition, shown as a sample. */}
      <section className="mx-auto grid max-w-6xl gap-10 px-4 pt-20 sm:px-6 sm:pt-28 md:grid-cols-[auto_1fr] md:items-center">
        <PridePass number={1} name="Your name" since="Launch" photo={SAMPLES.portraitStreet} className="mx-auto w-[260px] rotate-[-2deg]" />
        <div>
          <p className="retro text-[1.25rem] text-petrol">PROPOSAL · PENDING APPROVAL</p>
          <h2 className="v3-title mt-2 text-[clamp(1.875rem,1.3rem+2vw,2.75rem)]">Here from the beginning.</h2>
          <p className="mt-4 max-w-md text-[1.0625rem] leading-relaxed text-ink-muted">
            We&apos;d like founding hosts to keep something to remember it by: a
            small printed pass. Whether and how that happens is still being
            decided, so this one is a sample.
          </p>
        </div>
      </section>

      {/* Close. */}
      <section className="mx-auto max-w-6xl px-4 pt-20 sm:px-6 sm:pt-28">
        <div className="relative overflow-hidden rounded-md bg-gold-tint px-6 py-14 text-center sm:px-12">
          <SunRays className="pointer-events-none absolute left-1/2 top-[72%] w-[min(760px,130%)] -translate-x-1/2 text-gold/45" />
          <p className="v3-title relative mx-auto max-w-[16ch] text-[clamp(2rem,1.4rem+2.4vw,3.25rem)]">Have a home to share? Be one of the first.</p>
          <Link href="/new" className="v3-action v3-action-petrol relative mx-auto mt-8 !flex max-w-xs">Share your home <Arrow className="v3-action-arrow" /></Link>
          <p className="relative mt-4 text-xs text-ink-muted">Planned offer. Terms to be confirmed at launch.</p>
        </div>
      </section>
    </>
  );
}
