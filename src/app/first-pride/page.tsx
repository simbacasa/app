import Link from "next/link";
import { SunRays, RayLines } from "@/components/brand/sun-rays";
import { FirstPrideCard } from "@/components/brand/member-card";
import { Sticker } from "@/components/brand/sticker";

export const metadata = {
  title: "The First Pride · SimbaCasa",
  description: "100 hosts. One new beginning. The first hundred hosts on SimbaCasa get three months free.",
};

/**
 * The First Pride: launch campaign landing page. CONCEPT.
 *
 * The offer (first 100 hosts, three months free) comes from the brand brief.
 * Numbered cards and lasting recognition are design proposals: nothing in
 * the data marks founding hosts yet, so this page shows no counts and no
 * claimed numbers.
 */
export default function FirstPridePage() {
  return (
    <>
      <section className="surface-petrol grain on-petrol relative overflow-hidden">
        <RayLines className="absolute -right-1/4 top-1/2 w-[110%] -translate-y-1/2 text-background/[0.07]" />
        <SunRays className="absolute -right-[20%] -bottom-[55%] w-[min(900px,110vw)] text-gold motion-safe:animate-rays" />
        <div className="relative z-[2] mx-auto max-w-6xl px-4 pt-16 pb-20 sm:pt-24 sm:pb-32">
          <p className="retro text-retro text-gold">THE FIRST PRIDE · 001—100 · BERLIN</p>
          <h1 className="display text-hero mt-5 max-w-[11ch] text-background">
            100 hosts. <em>One new beginning.</em>
          </h1>
          <p className="mt-6 max-w-md text-body text-background/85">
            The first hundred people to share a home on SimbaCasa get three
            months free, and a place in the story: The First Pride.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/new" className="btn btn-gold">Share your home</Link>
            <Link href="#how" className="btn btn-ghost-light">How it works</Link>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 pt-20 sm:pt-28 grid gap-12 lg:grid-cols-[1fr_1fr] lg:items-center">
        <div>
          <h2 className="display text-editorial">Every home has <em>a beginning.</em></h2>
          <p className="mt-4 max-w-md text-body text-ink-muted">
            This isn&apos;t a discount. It&apos;s an invitation: to be one of the
            people who opened their door first, and to help shape what this
            community becomes while it&apos;s still small enough to shape.
          </p>
        </div>
        <div className="relative mx-auto w-full max-w-[420px]">
          <FirstPrideCard number={27} />
          <Sticker kind="beginning" size={150} className="absolute -top-12 -right-4" animate delay={300} />
        </div>
      </section>

      <section id="how" className="scroll-mt-6 mx-auto max-w-6xl px-4 pt-28 sm:pt-36">
        <div className="rule-ink pt-6 grid gap-10 md:grid-cols-3">
          {[
            ["Share a home", "A room, a flat, a few weeks or a few months. Post it on SimbaCasa."],
            ["Verify once", "Like everyone who posts, you'll have your ID checked by an admin."],
            ["Three months on us", "If you're among the first 100 hosts, your membership starts with three free months."],
          ].map(([h, p], i) => (
            <div key={h}>
              <span className="retro text-[1.5rem] text-petrol">{String(i + 1).padStart(2, "0")}</span>
              <p className="mt-1 text-title font-semibold">{h}</p>
              <p className="mt-1.5 text-[0.9375rem] text-ink-muted">{p}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 pt-24 sm:pt-32">
        <h2 className="display text-section">One hundred places at the table.</h2>
        <p className="mt-2 text-sm text-ink-muted max-w-md">Each founding host would get their own number, printed on their membership card.</p>
        {/* A printed sheet of numbers, like a raffle book: none claimed here. */}
        <ol className="mt-8 grid grid-cols-5 gap-px overflow-hidden rounded-md border border-line bg-line sm:grid-cols-10" aria-label="Numbers 001 to 100">
          {Array.from({ length: 100 }, (_, i) => (
            <li key={i} className="retro grid aspect-[1.4/1] sm:aspect-[1.8/1] place-items-center bg-background text-[1.125rem] text-ink-muted sm:text-[1.25rem]">
              {String(i + 1).padStart(3, "0")}
            </li>
          ))}
        </ol>
      </section>

      <section className="mx-auto max-w-6xl px-4 pt-24 sm:pt-32">
        <div className="relative overflow-hidden rounded-md bg-gold-tint px-6 py-12 sm:px-12 text-center">
          <SunRays className="absolute left-1/2 -translate-x-1/2 top-[72%] w-[min(760px,130%)] text-gold/45" />
          <p className="display relative text-editorial mx-auto max-w-[16ch]">Have a home to share? <em>Be one of the first.</em></p>
          <Link href="/new" className="btn btn-primary relative mt-6">Share your home</Link>
          <p className="relative mt-4 text-xs text-ink-muted">Terms of the offer to be confirmed at launch.</p>
        </div>
      </section>
    </>
  );
}
