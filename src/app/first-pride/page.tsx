import Link from "next/link";
import { SunRays, RayLines } from "@/components/brand/sun-rays";
import { PrideTicket } from "@/components/v3/pride";
import { LAUNCH_OFFER, LAUNCH_OFFER_SMALL_PRINT, chargingNotice } from "@/lib/launch-copy";
import { Print, SAMPLES, PaperNote } from "@/components/v3/kit";

export const metadata = {
  title: "The First Pride · SimbaCasa",
  description: "The First Pride is SimbaCasa's pilot: about 30 to 50 members try the new platform first and help shape it.",
};

// The free-period copy names the charging date while it is ahead, so it must not be frozen at build time.
export const dynamic = "force-dynamic";

/**
 * The First Pride: launch campaign landing page. In V6 the campaign keeps
 * its own expression (petrol, ticket, rays) apart from everyday utility.
 *
 * Sprint 1 (P0-B): the First Pride is the pilot of about 30–50 members
 * (Product Spec V1.0, App. C). The earlier "first 100 hosts, three months
 * free" offer is superseded and no longer shown. Free posting until
 * memberships begin (src/lib/publishing-rights.ts) is marked planned. Nothing in the data marks pilot members, so this page shows no
 * counts and no serials.
 */
export default function FirstPridePage() {
  return (
    <>
      {/* Campaign hero: the most expressive surface on the site. */}
      <section className="v3-petrol on-petrol relative isolate overflow-hidden">
        <RayLines className="pointer-events-none absolute -right-1/4 top-1/2 -z-10 w-[110%] -translate-y-1/2 text-background/[0.07]" />
        <SunRays className="pointer-events-none absolute -bottom-[60%] -right-[14%] -z-10 w-[min(760px,110vw)] text-gold/80" />
        <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 pt-12 pb-20 sm:px-6 sm:pt-16 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:pb-28">
          <div>
            <p className="retro text-[1.125rem] tracking-[0.08em] text-gold sm:text-[1.375rem]">THE FIRST PRIDE <span className="mx-1.5">·</span> PILOT <span className="mx-1.5">·</span> BERLIN</p>
            <h1 className="v3-title mt-4 text-[clamp(3rem,1.6rem+6vw,6.25rem)] leading-[0.92] text-background">
              A small pride.<br /><span className="italic text-gold">One new beginning.</span>
            </h1>
            <p className="mt-6 max-w-[36ch] text-[1.0625rem] leading-relaxed text-background/85">
              SimbaCasa is a community of about 17,000 people, now moving to its
              own platform. The First Pride is the pilot: about 30 to 50 members,
              hosts and seekers, try it first and help shape it.
            </p>
            <div className="mt-8 grid max-w-lg gap-3 sm:grid-cols-2">
              <Link href="/post" className="btn btn-gold !min-h-12">Post a home or a search</Link>
              <Link href="#how" className="inline-flex min-h-12 items-center justify-center font-medium text-background underline underline-offset-4 sm:justify-start">How it works</Link>
            </div>
          </div>
          <div className="relative">
            <PrideTicket pilot notchBg="var(--color-petrol)" className="mx-auto -rotate-3" />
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
            each other. What&apos;s new is this platform. The First Pride is
            the small group who use it first, tell us what works and what
            doesn&apos;t, and help shape it while it&apos;s still early.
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
            ["Get approved", "Every pilot member is approved by the community first. That's community approval, not an official ID check: how we verify identity is still being decided."],
            ["Post a home or a search", "A room, a flat, a few weeks or a few months. Published homes and searches are visible to approved members and shared in the community's Telegram group."],
            ["Tell us what works", "The pilot runs for a short period. What you tell us decides what changes before SimbaCasa opens more widely."],
          ].map(([h, p], i) => (
            <div key={h}>
              <span className="retro text-[1.75rem] leading-none text-petrol">{String(i + 1).padStart(2, "0")}</span>
              <p className="mt-2 text-[1.25rem] font-semibold">{h}</p>
              <p className="mt-1.5 text-[0.9375rem] leading-relaxed text-ink-muted">{p}</p>
            </div>
          ))}
        </div>
      </section>

      {/* The numbered founding-host grid and the printed pass are proposals.
          Until their mechanics are approved they live in the Brand Lab
          (/brand-lab/v3#pride), not on this page. */}

      {/* Close. */}
      <section className="mx-auto max-w-6xl px-4 pt-20 sm:px-6 sm:pt-28">
        <div className="relative overflow-hidden rounded-md bg-gold-tint px-6 py-14 text-center sm:px-12">
          <p className="v3-title relative mx-auto max-w-[16ch] text-[clamp(2rem,1.4rem+2.4vw,3.25rem)]">Have a home to share, or need one?</p>
          <Link href="/post" className="btn btn-primary relative mx-auto mt-8 !flex !min-h-12 max-w-xs">Post a home or a search</Link>
          <p className="relative mx-auto mt-4 max-w-md text-xs text-ink-muted">
            {chargingNotice() ?? LAUNCH_OFFER} {LAUNCH_OFFER_SMALL_PRINT}
          </p>
        </div>
      </section>
    </>
  );
}
