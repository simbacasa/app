import Link from "next/link";
import { LionMark } from "@/components/brand/lion-mark";
import { SunRays, RayLines } from "@/components/brand/sun-rays";
import { Sticker } from "@/components/brand/sticker";
import { PixelLion } from "@/components/brand/pixel-lion";
import { Print, SAMPLES, TapeLabel, Swash, Icon, Arrow, PaperNote, type IconName } from "@/components/v3/kit";

export const metadata = {
  title: "About · SimbaCasa",
  description: "A more human way to find home. How SimbaCasa grew out of a Berlin Telegram group, and how it works.",
};

const TRUST: [IconName, string, string][] = [
  ["people", "Approval", "Every new member is approved by an admin, often after an invite from someone already here. Approved members see full listings and can say hello."],
  ["verified", "Identity", "Before you publish a home or a search, you send a photo of your ID and a selfie. An admin compares them, then both photos are deleted."],
  ["fair", "Fairness", "Hosts sign the Fair Rent Pledge: no profit on someone who needs a home. If a price seems unfair, anyone can report it and an admin takes a look."],
];

const BELIEFS: [string, string, number][] = [
  ["People before properties.", "Every home has a person behind it, and every search is someone with a story.", -2],
  ["Trust without coldness.", "Checks that protect everyone, explained like a friend would.", 1.5],
  ["Fairness without hierarchy.", "Hosts and seekers, big and small contributions: same profile, same standing.", -1],
  ["Independent.", "Grown out of a community, not a property portal. It should feel that way, too.", 2],
];

/** V3 brand page: the story, the name, how trust works, what we believe. */
export default function AboutPage() {
  return (
    <>
      {/* Hero: petrol, headline left, two prints right. */}
      <section className="v3-petrol on-petrol relative isolate overflow-hidden">
        <RayLines className="pointer-events-none absolute -right-1/4 top-1/2 -z-10 w-[110%] -translate-y-1/2 text-background/[0.06]" />
        <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 pt-12 pb-16 sm:px-6 sm:pt-16 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:pb-24">
          <div>
            <p className="retro text-[1.125rem] tracking-[0.08em] text-gold sm:text-[1.25rem]">ABOUT <span className="mx-1.5">/</span> BERLIN <span className="mx-1.5">/</span> SINCE THE GROUP CHAT</p>
            <h1 className="v3-title mt-4 max-w-[13ch] text-[clamp(2.5rem,1.5rem+4.4vw,5rem)] text-background">
              A more human way to find <span className="relative inline-block">home.<Swash /></span>
            </h1>
            <p className="mt-6 max-w-[38ch] text-[1.0625rem] leading-relaxed text-background/85">
              SimbaCasa is a closed community board for rooms, flatshares and
              sublets in Berlin. People offer homes, people say what they need,
              and everyone who posts is verified.
            </p>
          </div>
          <div className="relative mx-auto aspect-[1/0.8] w-full max-w-[560px]">
            <SunRays className="pointer-events-none absolute -right-[6%] -top-[12%] w-[34%] text-gold" only={(i) => i >= 1 && i <= 5} />
            <Print src={SAMPLES.pizza.src} alt={SAMPLES.pizza.alt} tilt={-4} tape="top-left"
                   className="absolute left-0 top-[6%] w-[62%]" aspect="aspect-[4/3]" />
            <Print src={SAMPLES.portraitStreet.src} alt={SAMPLES.portraitStreet.alt} tilt={3.5}
                   className="absolute right-0 bottom-[4%] z-[2] w-[48%]" aspect="aspect-[4/5]" />
            <p className="absolute -bottom-3 left-0 text-[0.75rem] text-background/70">Sample photos, not members</p>
          </div>
        </div>
      </section>

      {/* How it started: pinned to the board. */}
      <section className="mx-auto max-w-7xl px-4 pt-16 sm:px-6 sm:pt-24">
        <div className="v3-board relative rounded-md px-5 pt-12 pb-10 sm:px-10 lg:px-14">
          <TapeLabel className="absolute -top-4 left-6 sm:left-10">How it started</TapeLabel>
          <div className="grid gap-10 lg:grid-cols-[1.2fr_1fr] lg:items-start">
            <p className="display text-[clamp(1.5rem,1.15rem+1.3vw,2.375rem)] leading-snug font-[420] text-ink">
              It started as a Telegram group in Berlin. People posted rooms,
              people posted what they needed, and other people helped. It grew
              to about 17,000 members: a city&apos;s worth of spare rooms, summer
              sublets and &ldquo;my friend is leaving in March&rdquo;.
            </p>
            <div className="space-y-5 text-[1rem] leading-relaxed text-ink-muted">
              <p>
                Group chats are wonderful and chaotic. Good offers scroll away in
                an hour, nobody knows who&apos;s real, and prices creep up because
                someone, somewhere, will pay.
              </p>
              <p>
                SimbaCasa keeps what worked, people helping people, and adds a
                little structure: approved members, verified identities, a
                fair-price pledge, and search that shows you what nearly fits as
                well as what fits exactly.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* The name. */}
      <section className="mx-auto max-w-6xl px-4 pt-20 sm:px-6 sm:pt-28">
        <div className="grid items-center gap-10 md:grid-cols-[auto_1fr]">
          <div className="v3-petrol relative grid size-60 place-items-center overflow-hidden rounded-md sm:size-72">
            <SunRays className="pointer-events-none absolute left-1/2 top-1/2 w-[150%] -translate-x-1/2 -translate-y-1/2 text-gold/15" />
            <LionMark size={160} className="relative text-gold" label="The SimbaCasa lion" />
          </div>
          <div>
            <h2 className="v3-title text-[clamp(2rem,1.4rem+2.4vw,3.25rem)]">Simba means lion. Casa means home.</h2>
            <p className="mt-4 max-w-md text-[1.0625rem] leading-relaxed text-ink-muted">
              The lion looks after the home. Its mane is made of sun rays:
              protection and warmth in one shape. Not a mascot, not a cartoon.
              A guardian, and a neighbour.
            </p>
          </div>
        </div>
      </section>

      {/* Trust: plain and factual, so no stickers here. */}
      <section id="trust" className="mx-auto max-w-6xl scroll-mt-6 px-4 pt-20 sm:px-6 sm:pt-28">
        <div className="grid gap-10 border-t-2 border-ink pt-8 lg:grid-cols-[1fr_1.5fr]">
          <div>
            <h2 className="v3-title text-[clamp(2rem,1.4rem+2.4vw,3.25rem)]">Everyone verifies.</h2>
            <p className="mt-4 max-w-sm text-[1.0625rem] leading-relaxed text-ink-muted">
              Knowing who we&apos;re sharing with makes all the difference. So we
              ask the same of everyone, hosts and seekers alike.
            </p>
          </div>
          <ol className="grid gap-8 sm:grid-cols-3 sm:gap-6">
            {TRUST.map(([icon, h, p], i) => (
              <li key={h}>
                <div className="flex items-center gap-3 text-petrol">
                  <Icon name={icon} className="size-8" />
                  <span className="retro text-[1.375rem] leading-none">{String(i + 1).padStart(2, "0")}</span>
                </div>
                <p className="mt-3 text-[1.125rem] font-semibold">{h}</p>
                <p className="mt-1.5 text-[0.9375rem] leading-relaxed text-ink-muted">{p}</p>
              </li>
            ))}
          </ol>
        </div>
        <p className="mt-8 max-w-2xl text-sm text-ink-muted">
          A verified identity tells you who someone is. It doesn&apos;t promise how
          they&apos;ll behave or make any arrangement safe on its own: meet, ask
          questions and agree things the way you would anywhere.
        </p>
      </section>

      {/* Membership, in one strip. */}
      <section className="mx-auto max-w-6xl px-4 pt-20 sm:px-6 sm:pt-28">
        <div className="relative overflow-hidden rounded-md bg-gold-tint px-6 py-12 sm:px-12">
          <div className="absolute right-6 top-6 hidden sm:block"><Sticker kind="fair" size={120} tilt={-6} /></div>
          <h2 className="v3-title max-w-[18ch] text-[clamp(1.875rem,1.3rem+2vw,2.75rem)]">A little from everyone, a better place for all.</h2>
          <p className="mt-4 max-w-lg text-[1.0625rem] leading-relaxed text-ink-muted">
            Browsing is free. The plan is one yearly, pay-what-you-want
            membership for everyone who publishes, from €10. Same membership,
            whatever you give.
          </p>
          <Link href="/membership" className="v3-action v3-action-petrol mt-7 !min-h-12 !text-[1.0625rem]">About membership <Arrow className="v3-action-arrow !size-5" /></Link>
        </div>
      </section>

      {/* Beliefs: four notes pinned up. */}
      <section className="mx-auto max-w-6xl px-4 pt-20 sm:px-6 sm:pt-28">
        <TapeLabel as="h2">What we believe</TapeLabel>
        <ul className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {BELIEFS.map(([t, d, tilt]) => (
            <li key={t} className="v3-board-card rounded-sm p-5" style={{ transform: `rotate(${tilt}deg)` }}>
              <p className="display text-[1.375rem] font-[650] leading-tight">{t}</p>
              <p className="mt-2 text-[0.9375rem] leading-relaxed text-ink-muted">{d}</p>
            </li>
          ))}
        </ul>
      </section>

      {/* Sign-off. */}
      <section className="mx-auto max-w-5xl px-4 pt-24 pb-4 text-center sm:px-6 sm:pt-32">
        <PixelLion size={54} className="mx-auto text-petrol" />
        <p className="v3-title mt-6 text-[clamp(2rem,1.3rem+2.8vw,3.5rem)]">Find your people. <span className="italic">Find your place.</span></p>
        <PaperNote className="mt-6 !text-[1.25rem]" tilt={-3}>Feeling home, wherever you go.</PaperNote>
        <div className="mx-auto mt-10 grid max-w-xl gap-4 sm:grid-cols-2">
          <Link href="/#find" className="v3-action v3-action-petrol">Find a home <Arrow className="v3-action-arrow" /></Link>
          <Link href="/new" className="v3-action v3-action-outline">Share a home <Arrow className="v3-action-arrow" /></Link>
        </div>
      </section>
    </>
  );
}
