import Link from "next/link";
import { SAMPLES } from "@/components/v3/kit";
import { LionSeal } from "@/components/v6/lion-seal";

export const metadata = {
  title: "About · SimbaCasa",
  description: "A more human way to find home. How SimbaCasa grew out of a Berlin Telegram group and how it works.",
};

const TRUST: [string, string][] = [
  ["Community approval", "Every new member is approved by an admin, often after an invite from someone already here. Approved members see full listings, see what others are looking for and can say hello."],
  ["Identity", "Community approval isn't an official ID verification. How SimbaCasa verifies identity is still being decided. During the pilot we aren't collecting new ID documents."],
  ["Fairness", "Hosts sign the Fair Rent Pledge: no profit on someone who needs a home. If a price seems unfair, anyone can report it and an admin takes a look."],
];

const BELIEFS: [string, string][] = [
  ["You're dealing with a person.", "Every post comes from a member, not an agency. You write to them directly on Telegram."],
  ["Fair rent.", "Hosts promise not to profit from someone who needs a home. If a price looks wrong, tell us."],
  ["Members only.", "An admin approves everyone who joins. No star ratings, no super hosts."],
  ["It started in a group chat.", "SimbaCasa grew out of a Telegram group of about 17,000 people helping each other find a room. This is the same group, with a better noticeboard."],
];

/** V6 About: the origin, the lion, how trust works and what we believe, in a light editorial layout. */
export default function AboutPage() {
  return (
    <div className="mx-auto max-w-6xl px-5 lg:px-6">
      <section className="pt-6 lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,0.9fr)] lg:items-end lg:gap-16 lg:pt-14">
        <div>
          <p className="v6-edition">About · Berlin · Since the group chat</p>
          <h1 className="v6-display mt-4 max-w-[14ch] text-petrol">A more human way to find home.</h1>
          <p className="mt-5 max-w-[40ch] text-[1.0625rem] leading-relaxed">
            SimbaCasa is a closed community board for rooms, flatshares and
            sublets in Berlin. People offer homes and share what they need. The community approves every member first.
          </p>
        </div>
        <figure className="mt-8 lg:mt-0">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={SAMPLES.cooking.src} alt={SAMPLES.cooking.alt} className="aspect-[4/3] w-full object-cover" />
          <figcaption className="mt-2 text-[0.6875rem] text-ink-muted">Sample photograph, not members.</figcaption>
        </figure>
      </section>

      <section className="pt-14 lg:pt-24">
        <p className="v6-edition">How it started</p>
        <p className="v6-h1 mt-3 max-w-[28ch]">
          It started the way most good things in Berlin start: someone needed a
          room and someone else knew someone.
        </p>
        <ol className="mt-8 grid gap-6 md:grid-cols-3 md:gap-10">
          {[
            ["Then", "A Telegram group. People posted rooms, people posted what they needed and other people helped. It grew to about 17,000 of us: spare rooms, summer sublets, “my friend is leaving in March”."],
            ["The catch", "Group chats are wonderful and chaotic. Good offers scrolled away in an hour, nobody knew who was real and prices crept up because someone, somewhere, would pay."],
            ["Now", "We kept the part that worked, people helping people and added a little structure: approved members, a fair-price pledge and a search that shows what nearly fits too."],
          ].map(([k, t]) => (
            <li key={k} className="border-t border-[#E8E1D6] pt-4">
              <p className="font-medium text-petrol">{k}</p>
              <p className="mt-1.5 text-[0.9375rem] leading-relaxed text-ink-muted">{t}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="pt-14 lg:pt-24">
        <div className="flex items-start gap-6 lg:gap-10">
          <LionSeal size={96} label="The SimbaCasa lion" className="shrink-0 lg:!size-36" />
          <div>
            <h2 className="v6-h2">Simba means lion. Casa means home.</h2>
            <p className="mt-2 max-w-md text-[0.9375rem] leading-relaxed text-ink-muted">
              Our lion looks after the home. Its mane is made of sun rays, so
              it&apos;s protection and warmth in one shape. It isn&apos;t a mascot or
              a cartoon: more like a neighbour who keeps an eye out.
            </p>
          </div>
        </div>
      </section>

      <section id="trust" className="scroll-mt-6 pt-14 lg:pt-24">
        <p className="v6-edition">Trust</p>
        <h2 className="v6-h1 mt-2">Approved by the community.</h2>
        <p className="mt-2 max-w-md text-[0.9375rem] leading-relaxed text-ink-muted">
          Knowing who we&apos;re sharing with makes all the difference. So we ask
          the same of everyone, hosts and seekers alike.
        </p>
        <ol className="mt-6 grid gap-6 md:grid-cols-3 md:gap-10">
          {TRUST.map(([h, p], i) => (
            <li key={h} className="border-t border-[#E8E1D6] pt-4">
              <p className="font-medium"><span className="mr-2 text-petrol tabular-nums">{i + 1}</span>{h}</p>
              <p className="mt-1.5 text-[0.9375rem] leading-relaxed text-ink-muted">{p}</p>
            </li>
          ))}
        </ol>
        <p className="mt-6 max-w-2xl text-sm text-ink-muted">
          Being approved tells you someone is part of the community. It doesn&apos;t promise how
          they&apos;ll behave or make any arrangement safe on its own: meet, ask
          questions and agree things the way you would anywhere.
        </p>
      </section>

      <section className="pt-14 lg:pt-24">
        <div className="bg-gold-tint px-5 py-7 lg:px-10 lg:py-10">
          <p className="v6-edition">Membership</p>
          <h2 className="v6-h2 mt-2 max-w-[22ch]">A little from everyone, a better place for all.</h2>
          <p className="mt-2 max-w-lg text-[0.9375rem] leading-relaxed text-ink-muted">
            Searching for a place is free, and posting is free for the first
            6 weeks after launch. After that, the plan is one yearly,
            pay-what-you-want membership for everyone who publishes a home or
            a home search, from €10. Same membership,
            whatever you give.
          </p>
          <Link href="/membership" className="v6-link mt-2 inline-flex min-h-11 items-center">About membership</Link>
        </div>
      </section>

      <section id="principles" className="scroll-mt-6 pt-14 lg:pt-24">
        <h2 className="v6-h2">What we believe.</h2>
        <ul className="mt-4 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {BELIEFS.map(([t, d]) => (
            <li key={t} className="border-t border-[#E8E1D6] pt-4">
              <p className="font-medium">{t}</p>
              <p className="mt-1.5 text-[0.9375rem] leading-relaxed text-ink-muted">{d}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="pt-16 lg:pt-28">
        <p className="v6-display max-w-[16ch] text-petrol">Find your people.<br />Find your place.</p>
        <div className="mt-6 grid max-w-sm gap-2">
          <Link href="/search" className="btn btn-primary !min-h-12">Find a home</Link>
          <Link href="/new" className="v6-link inline-flex min-h-11 items-center justify-center">Share a home</Link>
        </div>
      </section>
    </div>
  );
}
