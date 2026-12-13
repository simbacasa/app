import { existsSync } from "node:fs";
import { join } from "node:path";
import { HistoryBack } from "@/components/v6/history-back";
import Link from "next/link";
import { SAMPLES } from "@/components/v3/kit";
import { LionSeal } from "@/components/v6/lion-seal";

export const metadata = {
  title: "About · SimbaCasa",
  description: "A shared idea of home. What began as a small community in Berlin has grown into a network of thousands of people finding and sharing homes.",
};

const TRUST = [
  [
    "Knowing who you're sharing with.",
    "Members verify their identity before they can contact one another, helping create a safer environment for sharing homes.",
    "/landing/trust-identity-card.png",
  ],
  [
    "Getting to know each other.",
    "Personal profiles and direct conversations give you a glimpse of the people behind the posts. You decide who you feel comfortable sharing with.",
    "/landing/community-together.png",
  ],
  [
    "Keeping rent fair.",
    "We encourage fair rents and transparent conditions. Members can flag overpriced offers for our team to review.",
    "/landing/community-key.png",
  ],
  [
    "Looking out for each other.",
    "If something doesn't feel right, you can reach out to our team. Everyone has a part to play in looking after the community.",
    "/landing/trust-hand-and-heart.png",
  ],
] as const;

const sofaPreview = "/landing/about-preview/retro-sofa-1200.webp";

export default function AboutPage() {
  const showSofa = process.env.NODE_ENV === "development"
    && existsSync(join(process.cwd(), "public", sofaPreview));
  return (
    <div className="mx-auto max-w-6xl px-5 pt-4 lg:px-6">
      <HistoryBack fallback="/" />
      <div className="mt-5 space-y-11 lg:mt-8 lg:space-y-16">
        <section aria-labelledby="about-story" className="grid items-center gap-6 md:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:gap-16">
          <div>
            <p className="font-retro text-xl text-petrol">Born in Berlin.</p>
            <h1 id="about-story" className="v6-display mt-2 text-balance text-petrol">A shared idea of home.</h1>
            <div className="mt-4 max-w-[55ch] space-y-3 text-pretty leading-relaxed text-ink-soft">
              <p>SimbaCasa began with a simple idea: what if finding a home could happen through a community rather than an anonymous marketplace?</p>
              <p>What started as a small group in Berlin grew organically into a community of thousands, opening their doors and helping each other find a place to stay.</p>
              <p>We want to make it easier to find and share homes, build trust and give the community room to grow. Along the way, we want to keep the spirit that brought us together.</p>
            </div>
          </div>
          <figure className="min-w-0 px-1">
            <div className="landing-polaroid">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {showSofa ? <img
                src={sofaPreview}
                srcSet={`/landing/about-preview/retro-sofa-640.webp 640w, ${sofaPreview} 1200w`}
                sizes="(min-width: 72rem) 490px, (min-width: 48rem) 46vw, calc(100vw - 3.5rem)"
                width={1200}
                height={775}
                style={{ aspectRatio: "auto", height: "auto" }}
                alt="Three friends relaxing on a red sofa in a retro living room."
              /> : <img src={SAMPLES.cooking.src} alt={SAMPLES.cooking.alt} />}
            </div>
            {!showSofa && <figcaption className="mt-3 text-center text-xs text-ink-muted">Sample photograph for illustration.</figcaption>}
          </figure>
        </section>

        <section aria-labelledby="about-spirit" className="flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:gap-8 lg:gap-12">
          <LionSeal size={152} label="The SimbaCasa lion" className="!size-24 sm:!size-32 lg:!size-40" />
          <div>
            <h2 id="about-spirit" className="v6-h1 text-balance text-petrol">The spirit of SimbaCasa.</h2>
            <div className="mt-3 max-w-prose space-y-2 text-pretty leading-relaxed text-ink-muted">
              <p>Lions live in prides. They look out for one another and find strength in being together.</p>
              <p>Our lion, with its mane of sun rays, brings together two things we believe in: the warmth of a home and the strength of a community.</p>
              <p>Both are at the heart of SimbaCasa.</p>
            </div>
          </div>
        </section>

        <section id="trust" aria-labelledby="about-trust" className="scroll-mt-6">
          <h2 id="about-trust" className="v6-h1 text-petrol">How trust works here.</h2>
          <ul className="mt-5 grid gap-5 md:grid-cols-2 lg:gap-x-16 lg:gap-y-6">
            {TRUST.map(([heading, copy, icon]) => (
              <li key={heading} className="grid grid-cols-[2rem_minmax(0,1fr)] items-start gap-x-3 md:grid-cols-[2.5rem_minmax(0,1fr)] md:gap-x-4">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={icon} width={40} height={40} alt="" className="size-8 md:size-10 [image-rendering:pixelated]" />
                <div>
                  <h3 className="display text-xl leading-snug text-petrol">{heading}</h3>
                  <p className="mt-1 max-w-[52ch] text-pretty text-[0.9375rem] leading-relaxed text-ink-soft">{copy}</p>
                </div>
              </li>
            ))}
          </ul>
          <p className="mt-5 max-w-prose text-pretty text-sm leading-relaxed text-ink-muted">
            Identity verification helps establish trust, but doesn&apos;t replace getting to know someone and taking care when arranging a stay.
          </p>
        </section>

        <section aria-labelledby="about-membership">
          <h2 id="about-membership" className="v6-h1 text-pretty text-petrol">A little from everyone, a better place for all.</h2>
          <p className="mt-3 max-w-prose text-pretty leading-relaxed text-ink-muted">
            We want SimbaCasa to remain independent, accessible and shaped by its community. Membership contributions help us maintain the platform and look after the community as it grows.
          </p>
          <Link href="/membership" className="btn btn-primary mt-4 min-h-11">Membership and Posting</Link>
        </section>
      </div>
    </div>
  );
}
