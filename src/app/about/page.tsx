import { HistoryBack } from "@/components/v6/history-back";
import { AboutDoor } from "@/components/about-door";
import { communityEntryAction, noticeGlobeApplicationAction } from "@/lib/noticeglobe-application";
import { onboardingReady } from "@/lib/onboarding-progress";
import { currentUser } from "@/lib/session";
import Link from "next/link";
import Image from "next/image";
import { LionSeal } from "@/components/v6/lion-seal";
import { freeLaunchWeeksText } from "@/lib/launch-copy";
import { ANNUAL_CONTRIBUTION_EUROS } from "@/lib/membership-contribution";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "About · SimbaCasa",
  description: "Born in Berlin, SimbaCasa is a home-sharing community with over 17,000 people. This website is our community’s new digital home.",
};

// The last value moves each drawing to the middle of its square, because their transparent edges differ.
const TRUST = [
  [
    "Knowing who you're sharing with.",
    "We read every application with care, because the people make this place. There's an identity check too.",
    "/about/identity-card.webp",
    "-4% -8%",
  ],
  [
    "People behind the posts.",
    "Get to know other members through their profiles and direct conversations. You decide who you feel comfortable sharing your home with.",
    "/about/conversation.webp",
    "0% -7%",
  ],
  [
    "Keeping rent fair.",
    "Rents should be fair and within reach. If a price looks too high, tell us and we'll take a look.",
    "/about/fair-rent.webp",
    "5% -7%",
  ],
  [
    "Looking out for each other.",
    "Trust is something we build together. If something doesn't feel right, let us know.",
    "/about/care.webp",
    "-3% 7%",
  ],
] as const;

/** A shorter page with points to skim, only to compare the two locally: /about?length=short. */
const SHORT_TRUST: Record<string, string> = {
  "People behind the posts.": "See their profile, reach out to them directly and then decide.",
  "Looking out for each other.": "If something doesn't feel right, let us know.",
};

const editorialBody = "text-pretty text-[0.9375rem] leading-relaxed text-ink-soft";
const editorialSubheading = "display text-xl leading-snug text-petrol";

export default async function AboutPage({ searchParams }: { searchParams: Promise<{ length?: string }> }) {
  const short = process.env.NODE_ENV === "development" && (await searchParams).length === "short";
  const viewer = await currentUser().catch(() => null);
  const member = Boolean(viewer && !viewer.isBanned && onboardingReady(viewer));
  const application = member ? null : noticeGlobeApplicationAction(viewer, "en");
  // Nobody is shown a door that stays closed to them.
  const action = member ? null : communityEntryAction(viewer, "en", application);
  const freePosting = freeLaunchWeeksText();
  const annualAmount = new Intl.NumberFormat("en-IE", {
    style: "currency", currency: "EUR", maximumFractionDigits: 0,
  }).format(ANNUAL_CONTRIBUTION_EUROS.happy);
  return (<>
    <div className="mx-auto max-w-6xl px-5 pt-4 lg:px-6">
      <HistoryBack fallback="/" />
      <div className="mt-5 space-y-12 pb-12 md:space-y-16 md:pb-16 lg:mt-8">
        <section aria-labelledby="about-story" className="grid items-center gap-6 md:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:gap-16">
          <div>
            <p className="font-retro text-xl text-petrol">Born in Berlin.</p>
            <h1 id="about-story" className="v6-display mt-2 text-balance text-petrol !text-[clamp(2rem,1.35rem+3vw,3.25rem)]">A shared idea of home.</h1>
            <div className={`mt-6 max-w-[55ch] space-y-3 ${editorialBody}`}>
              <p>SimbaCasa began with a simple idea: what if finding a home could happen through a community rather than an anonymous marketplace?</p>
              <p>What started as a small chat group in Berlin has grown to over 17,000 members, sharing their homes and helping each other find one.</p>
              {!short && <>
              <p>Today, our community extends far beyond Berlin, connecting people and homes across the world.</p>
              <p>As SimbaCasa grows, so does the way we connect. With a home of our own, we want to make finding and sharing homes easier while keeping the spirit that brought us together in the first place.</p>
              </>}
            </div>
          </div>
          {/* On phones the drawing opens the page. It is small enough for the title and first lines to fit below it. */}
          <figure className="min-w-0 px-1 max-md:order-first max-md:-mb-2.5 max-md:mx-auto max-md:w-[min(100%,18.5rem)] md:-translate-y-3">
            <Image src="/about/berlin-dinner-graphite.webp" width={1536} height={1024}
              sizes="(max-width: 767px) 288px, (max-width: 1152px) 44vw, 488px"
              alt="Friends sharing a meal by an open window overlooking hills."
              className="h-auto w-full" loading="eager" />
          </figure>
        </section>

        <section aria-labelledby="about-spirit" className={`flex ${short ? "items-center gap-4" : "flex-col items-start gap-6"} bg-[#f3e7c7] px-5 py-5 sm:flex-row sm:items-center sm:gap-8 sm:px-7 sm:py-7 lg:gap-12 lg:px-10`}>
          <LionSeal size={152} label="The SimbaCasa lion" className={`${short ? "!size-20" : "!size-24"} shrink-0 sm:!size-32 lg:!size-40`} />
          <div>
            <h2 id="about-spirit" className="v6-h1 text-balance text-petrol">The spirit of SimbaCasa.</h2>
            <div className={`mt-6 max-w-prose space-y-3 ${editorialBody}`}>
              {short ? <p>Lions live in prides and look out for one another. The sun rays in our lion's mane stand for the warmth of a home.</p> : <>
              <p>Lions live in prides. They look out for one another and find strength in being together.</p>
              <p>Our lion, with its mane of sun rays, represents two things close to our hearts: the warmth of a home and the strength of a community.</p>
              <p>Because sometimes, finding a home is as much about the people as it is about the place.</p>
              </>}
            </div>
          </div>
        </section>

        <section id="trust" aria-labelledby="about-trust" className="scroll-mt-6">
          <h2 id="about-trust" className="v6-h1 text-center text-petrol">A community built on trust.</h2>
          <ul className="mt-6 grid gap-x-8 gap-y-6 md:grid-cols-2 lg:gap-x-14 lg:gap-y-8">
            {TRUST.map(([heading, copy, icon, translate]) => (
              <li key={heading} className="grid grid-cols-[4.5rem_minmax(0,1fr)] items-start gap-x-3 md:row-span-2 md:grid-cols-[5.375rem_minmax(0,1fr)] md:grid-rows-subgrid md:gap-x-4 md:gap-y-1">
                <Image src={icon} width={86} height={86} alt="" style={{ translate }} className="size-[4.5rem] md:row-span-2 md:size-[5.375rem]" />
                <div className="md:contents">
                  <h3 className={editorialSubheading}>{heading}</h3>
                  <p className={`max-w-[52ch] max-md:mt-1 ${editorialBody}`}>{short ? SHORT_TRUST[heading] ?? copy : copy}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="about-how-it-works" className="-mt-2 text-center">
          <h2 id="about-how-it-works" className="v6-h1 text-petrol">How it works.</h2>
          <ol className="mt-6 grid gap-x-8 gap-y-5 md:grid-cols-3 md:gap-y-1 lg:gap-x-12">
            {[
              ["Join the community.", "Ask a member to invite you. Already in our Telegram group? You can apply right away."],
              ["Find or share a home.", short ? "Explore homes, post your own or tell us all what you're looking for." : "Discover homes, publish your own offer or let the community know what you're looking for."],
              ["Get in touch.", short ? "Arrange your stay directly with each other." : "Arrange the details of your stay directly with each other."],
            ].map(([title, detail], i) => <li key={title} className="md:row-span-2 md:grid md:grid-rows-subgrid">
              <h3 className={editorialSubheading}>{short && `${i + 1}. `}{title}</h3>
              <p className={`mx-auto max-w-[52ch] max-md:mt-1 ${editorialBody}`}>{detail}</p>
            </li>)}
          </ol>
        </section>

        <section aria-labelledby="about-membership" className="text-center">
          <Image src="/about/friends-building-together.webp" width={750} height={500}
            sizes="(max-width: 767px) 200px, 250px" alt=""
            className="mx-auto mb-5 h-auto w-[200px] md:w-[250px]" />
          <h2 id="about-membership" className="v6-h1 text-balance text-petrol">
            Every contribution counts.
          </h2>
          <div className={`mx-auto mt-6 max-w-[43rem] space-y-3 lg:max-w-[39rem] ${editorialBody}`}>
            <p>We want SimbaCasa to remain independent, fair and accessible.</p>
            {short ? <ul className="mx-auto grid w-fit gap-2 text-left">
              {[
                "Explore homes and connect with members without an annual contribution.",
                `Post your own homes and searches from ${annualAmount} a year. Everyone gets the same benefits, whatever they give.`,
                ...(freePosting ? [freePosting] : []),
                "No commission on your rent.",
              ].map(point => <li key={point} className="grid grid-cols-[0.5rem_minmax(0,1fr)] gap-x-3 before:mt-2 before:size-2 before:bg-petrol before:content-['']">{point}</li>)}
            </ul> : <>
            <p>Once your application has been approved, you can choose how you contribute to SimbaCasa. As a member, you can discover homes and connect with others without an annual contribution.</p>
            <p>If you would like to publish your own offers or searches, annual contributions start at {annualAmount}. Everyone who chooses an annual contribution receives the same benefits, regardless of the amount.</p>
            {freePosting && <p>{freePosting}</p>}
            <p>We don't take a commission on your rent. Your contributions help us look after and continue developing SimbaCasa.</p>
            </>}
          </div>
          <Link href="/membership" className="btn mt-6 min-h-11 !rounded-none !border-petrol bg-[var(--pastel-seafoam,#a8cdc0)] text-petrol hover:bg-petrol-tint">How membership works</Link>
        </section>

        <section id="giving" aria-labelledby="about-giving" className="scroll-mt-6 text-center">
          <Image src="/about/moving-in.webp" width={750} height={759}
            sizes="(max-width: 767px) 210px, 250px" alt=""
            className="mx-auto mb-5 h-auto w-[210px] md:w-[250px]" />
          <h2 id="about-giving" className="v6-h1 text-balance text-petrol">More people deserve a place to call home.</h2>
          <p className={`mx-auto mt-6 max-w-[43rem] lg:max-w-[39rem] ${editorialBody}`}>
            In every year we make a profit, SimbaCasa gives 10% of it to initiatives that help people find a home, keep it or feel at home. We're starting in Berlin, with a focus on homelessness. We'll share which ones we support and how much we gave.
          </p>
        </section>

        <Image src="/about/shared-home-shoes.webp" width={600} height={300}
          sizes="(max-width: 767px) 168px, 200px" alt=""
          className="mx-auto -mt-2.5 block h-auto w-[168px] md:w-[200px]" />
      </div>
    </div>
    {(member || action) && <AboutDoor reader={member ? "member" : viewer ? "applicant" : "visitor"} action={action} needsInvitation={!member && !application} />}
  </>);
}
