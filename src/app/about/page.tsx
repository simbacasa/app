import Link from "next/link";
import { LionMark } from "@/components/brand/lion-mark";
import { SunRays } from "@/components/brand/sun-rays";
import { Sticker } from "@/components/brand/sticker";
import { PixelLion } from "@/components/brand/pixel-lion";
import { VerifiedMark } from "@/components/brand/trust";

export const metadata = {
  title: "About · SimbaCasa",
  description: "A more human way to find home. How SimbaCasa grew out of a Berlin Telegram group, and how it works.",
};

/** Brand layer B: the story, the principles, how trust works. */
export default function AboutPage() {
  return (
    <>
      <section className="surface-petrol grain on-petrol relative overflow-hidden">
        <SunRays className="absolute left-1/2 -translate-x-1/2 top-[56%] w-[min(880px,160vw)] text-gold motion-safe:animate-rays" />
        <div className="relative z-[2] mx-auto max-w-4xl px-4 pt-20 pb-40 sm:pt-28 sm:pb-56 text-center">
          <h1 className="display text-hero text-background mx-auto max-w-[14ch]">
            A more human way <em>to find home.</em>
          </h1>
          <p className="mx-auto mt-6 max-w-lg text-body text-background/85">
            Feeling home, wherever you go. That&apos;s the whole idea.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-3xl px-4 pt-20 sm:pt-28">
        <p className="display text-[clamp(1.5rem,1.2rem+1.2vw,2.25rem)] leading-snug">
          It started as a Telegram group in Berlin. People posted rooms, people
          posted what they needed, and <em>other people helped</em>. It grew to
          about 17,000 members: a city&apos;s worth of spare rooms, summer sublets
          and &ldquo;my friend is leaving in March&rdquo;.
        </p>
        <div className="mt-8 grid gap-6 text-body text-ink-muted sm:grid-cols-2">
          <p>
            Group chats are wonderful and chaotic. Good offers scroll away in an
            hour, nobody knows who&apos;s real, and prices creep up because
            someone, somewhere, will pay.
          </p>
          <p>
            SimbaCasa keeps what worked, people helping people, and adds a
            little structure: approved members, verified identities, fair
            prices, and search that shows you what <em>nearly</em> fits as well as
            what fits exactly.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-5xl px-4 pt-24 sm:pt-32">
        <div className="grid items-center gap-10 md:grid-cols-[auto_1fr]">
          <div className="surface-petrol grain relative grid size-56 place-items-center rounded-md sm:size-64">
            <LionMark size={150} className="relative z-[2] text-gold" label="The SimbaCasa lion" />
          </div>
          <div>
            <h2 className="display text-editorial">Simba means lion. <em>Casa means home.</em></h2>
            <p className="mt-4 max-w-md text-body text-ink-muted">
              The lion looks after the home. Its mane is made of sun rays:
              protection and warmth, in one shape. Not a mascot, not a
              cartoon. A guardian, and a neighbour.
            </p>
          </div>
        </div>
      </section>

      <section id="trust" className="scroll-mt-6 mx-auto max-w-5xl px-4 pt-24 sm:pt-32">
        <div className="rule-ink pt-6 grid gap-10 md:grid-cols-[1fr_1.3fr]">
          <div>
            <h2 className="display text-editorial">Everyone verifies. <em>Everyone belongs.</em></h2>
            <p className="mt-4 text-body text-ink-muted">
              Knowing who we&apos;re sharing with makes all the difference. So
              we ask the same of everyone, on both sides.
            </p>
          </div>
          <ol className="space-y-6">
            {[
              ["Approval", "Every new member is approved by an admin, often after an invite from someone already here. Approved members see full listings and can say hello.", "Approved member"],
              ["Identity", "Before you publish a home or a search, you send a photo of your ID and a selfie. An admin compares them, then both photos are deleted.", "ID checked"],
              ["Fairness", "Hosts sign the Fair Rent Pledge: no profit on someone who needs a home. If a price seems unfair, anyone can report it.", null],
            ].map(([h, p, mark], i) => (
              <li key={h} className="grid grid-cols-[2.5rem_1fr] gap-2">
                <span className="retro text-[1.5rem] leading-none text-petrol">{String(i + 1).padStart(2, "0")}</span>
                <div>
                  <p className="flex flex-wrap items-center gap-3 font-semibold">{h}{mark && <VerifiedMark label={mark} />}</p>
                  <p className="mt-1 text-[0.9375rem] text-ink-muted">{p}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
        <p className="mt-8 max-w-2xl text-sm text-ink-muted">
          A verified identity tells you who someone is. It doesn&apos;t promise how
          they&apos;ll behave or make any arrangement safe on its own: meet,
          ask questions and agree things the way you would anywhere.
        </p>
      </section>

      <section className="mx-auto max-w-5xl px-4 pt-24 sm:pt-32">
        <div className="relative overflow-hidden rounded-md bg-gold-tint px-6 py-12 sm:px-12">
          <div className="absolute right-6 top-6 hidden sm:block"><Sticker kind="fair" size={120} tilt={-6} /></div>
          <h2 className="display text-editorial max-w-[16ch]">A little from everyone. <em>A better place for all.</em></h2>
          <p className="mt-4 max-w-lg text-body text-ink-muted">
            Browsing is free. Everyone who publishes contributes through one
            yearly, pay-what-you-want membership, from €10. Same membership,
            whatever you give.
          </p>
          <Link href="/membership" className="btn btn-primary mt-6">About membership</Link>
        </div>
      </section>

      <section className="mx-auto max-w-5xl px-4 pt-24 sm:pt-32">
        <h2 className="display text-editorial">What we believe.</h2>
        <dl className="mt-8 grid gap-x-10 gap-y-8 sm:grid-cols-2">
          {[
            ["People before properties.", "Every home has a person behind it, and every search is someone with a story."],
            ["Trust without coldness.", "Checks that protect everyone, explained like a friend would."],
            ["Fairness without hierarchy.", "Hosts and seekers, big and small contributions: same profile, same standing."],
            ["Independent.", "Grown out of a community, not a property portal. It should feel that way, too."],
          ].map(([t, d]) => (
            <div key={t} className="border-t border-line pt-4">
              <dt className="display text-[1.5rem] leading-tight">{t}</dt>
              <dd className="mt-2 text-[0.9375rem] text-ink-muted">{d}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="mx-auto max-w-5xl px-4 pt-24 sm:pt-32 text-center">
        <PixelLion size={54} className="mx-auto text-petrol" />
        <p className="display mt-6 text-editorial">Find your people. <em>Find your place.</em></p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link href="/#find" className="btn btn-primary">Find a home</Link>
          <Link href="/new" className="btn btn-secondary">Share a home</Link>
        </div>
      </section>
    </>
  );
}
