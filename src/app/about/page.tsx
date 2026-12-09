import { HistoryBack } from "@/components/v6/history-back";
import Link from "next/link";
import { SAMPLES } from "@/components/v3/kit";
import { LionSeal } from "@/components/v6/lion-seal";

export const metadata = {
  title: "About · SimbaCasa",
  description: "A shared idea of home. What began as a small community in Berlin has grown into a network of thousands of people finding and sharing homes.",
};

const TRUST: [string, string][] = [
  [
    "Knowing who you’re sharing with.",
    "Behind every profile is a real person. Members verify their identity before they can contact one another, creating a safer environment for sharing homes.",
  ],
  [
    "Getting to know each other.",
    "Personal profiles give you a glimpse of the people behind the listings. You decide who you feel comfortable sharing your home with.",
  ],
  [
    "Keeping rent fair.",
    "We encourage fair prices and give members the possibility to flag overpriced listings for our team to review.",
  ],
  [
    "Looking out for each other.",
    "If something doesn’t feel right, you can reach out to our team. Everyone has a part to play in keeping SimbaCasa a trustworthy community.",
  ],
];

/** V6 About: the origin, the lion, trust and membership. */
export default function AboutPage() {
  return (
    <div className="mx-auto max-w-6xl px-5 pt-4 lg:px-6">
      <div className="mb-2"><HistoryBack fallback="/" /></div>
      <section className="pt-6 lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,0.9fr)] lg:items-end lg:gap-16 lg:pt-14">
        <div>
          <p className="v6-edition">Our Story · Born in Berlin</p>
          <h1 className="v6-display mt-4 max-w-[18ch] text-balance text-petrol">A shared idea of home.</h1>
          <p className="mt-5 max-w-[48ch] text-pretty text-[1.0625rem] leading-relaxed">
            What began as a small community in Berlin has grown into a network of thousands of people finding and sharing homes.
            We are now building a platform around what brought us together in the first place: trust, fairness and the simple idea of sharing what we have.
          </p>
        </div>
        <figure className="mt-8 lg:mt-0">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={SAMPLES.cooking.src} alt={SAMPLES.cooking.alt} className="aspect-[4/3] w-full object-cover" />
          <figcaption className="mt-2 text-[0.6875rem] text-ink-muted">Sample photograph, not members.</figcaption>
        </figure>
      </section>

      <section className="max-w-prose pt-14 lg:pt-24">
        <h2 className="v6-h1 text-balance">From a group chat to a shared home.</h2>
        <div className="mt-4 space-y-3 text-pretty text-[0.9375rem] leading-relaxed text-ink-soft">
          <p>Over the years, SimbaCasa has grown organically through people opening their homes, sharing opportunities and helping each other find a place to live.</p>
          <p>As the community grew, so did the possibilities - and the limitations of a group chat became increasingly apparent.</p>
          <p>With our own platform, we want to make finding and sharing homes easier, create a stronger foundation for trust and give the community room to grow, without losing the spirit that brought us together.</p>
        </div>
      </section>

      <section className="pt-14 lg:pt-24">
        <div className="flex flex-col items-start gap-5 sm:flex-row sm:gap-6 lg:gap-10">
          <LionSeal size={96} label="The SimbaCasa lion" className="shrink-0 lg:!size-36" />
          <div className="min-w-0">
            <h2 className="v6-h2 text-balance">The spirit of SimbaCasa.</h2>
            <div className="mt-2 max-w-md space-y-3 text-pretty text-[0.9375rem] leading-relaxed text-ink-muted">
              <p>Lions live in prides, looking out for one another and sharing a sense of belonging.</p>
              <p>Our lion, with its mane of sun rays, symbolises the warmth of a home and the strength of a community.</p>
              <p>Both are at the heart of SimbaCasa.</p>
            </div>
          </div>
        </div>
      </section>

      <section id="trust" className="max-w-prose scroll-mt-6 pt-14 lg:pt-24">
        <h2 className="v6-h1">How trust works here.</h2>
        <div className="mt-5 space-y-5 border-l border-line-strong pl-4 sm:pl-6">
          {TRUST.map(([heading, copy]) => (
            <div key={heading}>
              <h3 className="display text-xl leading-snug">{heading}</h3>
              <p className="mt-1 text-[0.9375rem] leading-relaxed text-ink-soft">{copy}</p>
            </div>
          ))}
        </div>
        <p className="mt-5 text-[0.9375rem] leading-relaxed text-ink-soft">
          Our team checks identity. When arranging a stay, ask questions and take the same care you would anywhere else.
        </p>
      </section>

      <section className="pt-14 lg:pt-24">
        <div className="bg-gold-tint px-5 py-7 lg:px-10 lg:py-10">
          <p className="v6-edition">Membership</p>
          <h2 className="v6-h2 mt-2 max-w-[22ch]">A little from everyone, a better place for all.</h2>
          <p className="mt-2 max-w-lg text-[0.9375rem] leading-relaxed text-ink-muted">
            We want SimbaCasa to remain accessible, independent and shaped by its community.
            Your contribution helps us look after the community, maintain the platform and keep SimbaCasa a fair and trustworthy place to find and share homes.
          </p>
          <Link href="/membership" className="v6-link mt-2 inline-flex min-h-11 items-center">More about membership</Link>
        </div>
      </section>
    </div>
  );
}
