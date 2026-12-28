import { applicationIntroduction } from "@/lib/application-profile";
import { HistoryBack } from "@/components/v6/history-back";
import Link from "next/link";
import Image from "next/image";
import { LionSeal } from "@/components/v6/lion-seal";
import { freeLaunchWeeksText } from "@/lib/launch-copy";
import { ANNUAL_CONTRIBUTION_EUROS } from "@/lib/membership-contribution";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "About · SimbaCasa",
  description: "Born in Berlin, SimbaCasa is a home-sharing community with around 17,000 people. This website is our community’s new digital home.",
};

const TRUST = [
  [
    ["Knowing who you're sharing with.", "Wissen, mit wem du dein Zuhause teilst."],
    ["New members go through an application and identity verification process before joining our community.", "Wer neu dazukommt, bewirbt sich und bestätigt seine Identität, bevor das Konto aktiviert wird."],
    "/about/identity-card.webp",
  ],
  [
    ["People behind the posts.", "Die Menschen hinter den Beiträgen."],
    ["Get to know other members through their profiles and direct conversations. You decide who you feel comfortable sharing your home with.", "Persönliche Profile und direkte Gespräche geben dir einen Eindruck davon, wer hinter den Beiträgen steckt. Du entscheidest, mit wem du gerne ein Zuhause teilst."],
    "/about/conversation.webp",
  ],
  [
    ["Keeping rent fair.", "Auf faire Mieten achten."],
    ["We believe in fair rents and transparent agreements. Members can report overpriced offers for our team to review.", "Wir setzen uns für faire Mieten und transparente Bedingungen ein. Mitglieder können überteuerte Angebote melden, damit unser Team sie prüft."],
    "/about/fair-rent.webp",
  ],
  [
    ["Looking out for each other.", "Aufeinander achten."],
    ["Trust is something we build together. If something doesn't feel right, let us know.", "Vertrauen entsteht gemeinsam. Wenn sich etwas für dich nicht richtig anfühlt, sag uns Bescheid."],
    "/about/care.webp",
  ],
] as const;

const editorialBody = "text-pretty text-[0.9375rem] leading-relaxed text-ink-soft";
const editorialSubheading = "display text-xl leading-snug text-petrol";

export default async function AboutPage({ searchParams }: { searchParams: Promise<{ lang?: string }> }) {
  const de = (await searchParams).lang === "de";
  const language = de ? 1 : 0;
  const freePosting = freeLaunchWeeksText(de ? "de" : "en");
  const annualAmount = new Intl.NumberFormat(de ? "de-DE" : "en-IE", {
    style: "currency", currency: "EUR", maximumFractionDigits: 0,
  }).format(ANNUAL_CONTRIBUTION_EUROS.happy);
  return (
    <div lang={de ? "de" : "en"} className="mx-auto max-w-6xl px-5 pt-4 lg:px-6">
      <HistoryBack fallback={de ? "/?lang=de" : "/"} />
      <div className="mt-5 space-y-10 pb-8 md:space-y-12 lg:mt-8">
        <section aria-labelledby="about-story" className="grid items-center gap-6 md:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:gap-16">
          <div>
            <p className="font-retro text-xl text-petrol">Born in Berlin.</p>
            <h1 id="about-story" className="v6-display mt-2 text-balance text-petrol !text-[clamp(2rem,1.35rem+3vw,3.25rem)]">{de ? "Eine gemeinsame Idee von Zuhause." : "A shared idea of home."}</h1>
            <div className={`mt-4 max-w-[55ch] space-y-3 ${editorialBody}`}>
              <p>{de ? "SimbaCasa begann mit einer einfachen Idee: Wie wäre es, wenn wir über eine Gemeinschaft ein Zuhause finden könnten?" : "SimbaCasa began with a simple idea: what if finding a home could happen through a community rather than an anonymous marketplace?"}</p>
              <p>{de ? "Aus einer kleinen Berliner Gruppe ist eine Gemeinschaft von rund 17.000 Menschen gewachsen. Sie öffnen einander ihre Türen und helfen sich, ein Zuhause zu finden." : "What started as a small group in Berlin grew organically into a community of around 17,000 people, opening their doors and helping each other find a place to call home."}</p>
              <p>{de ? "Heute reicht unsere Gemeinschaft weit über Berlin hinaus und verbindet Menschen und Wohnraum auf der ganzen Welt." : "Today, our community extends far beyond Berlin, connecting people and homes across the world."}</p>
              <p>{de ? "Mit SimbaCasa wächst auch die Art, wie wir miteinander in Kontakt bleiben. Auf unserer eigenen Website wollen wir es leichter machen, ein Zuhause zu finden und zu teilen. Dabei soll bleiben, was uns von Anfang an verbunden hat." : "As SimbaCasa grows, so does the way we connect. With a home of our own, we want to make finding and sharing homes easier while keeping the spirit that brought us together in the first place."}</p>
            </div>
          </div>
          <figure className="min-w-0 px-1 md:-translate-y-3">
            <Image src="/about/berlin-dinner-graphite.webp" width={1536} height={1024}
              sizes="(max-width: 767px) calc(100vw - 48px), (max-width: 1152px) 44vw, 488px"
              alt={de ? "Freunde essen gemeinsam an einem offenen Fenster mit Blick auf die Hügel." : "Friends sharing a meal by an open window overlooking hills."}
              className="h-auto w-full" loading="eager" />
          </figure>
        </section>

        <section aria-labelledby="about-spirit" className="flex flex-col items-start gap-4 bg-[#f3e7c7] px-5 py-5 sm:flex-row sm:items-center sm:gap-8 sm:px-7 sm:py-7 lg:gap-12 lg:px-10">
          <LionSeal size={152} label={de ? "Der SimbaCasa-Löwe" : "The SimbaCasa lion"} className="!size-24 sm:!size-32 lg:!size-40" />
          <div>
            <h2 id="about-spirit" className="v6-h1 text-balance text-petrol">{de ? "Was SimbaCasa ausmacht." : "The spirit of SimbaCasa."}</h2>
            <div className={`mt-3 max-w-prose space-y-2 ${editorialBody}`}>
              <p>{de ? "Löwen leben im Rudel. Sie passen aufeinander auf und sind gemeinsam stärker." : "Lions live in prides. They look out for one another and find strength in being together."}</p>
              <p>{de ? "Unser Löwe mit seiner Sonnenmähne verbindet zwei Dinge, die uns wichtig sind: die Wärme eines Zuhauses und die Kraft einer Gemeinschaft." : "Our lion, with its mane of sun rays, represents two things close to our hearts: the warmth of a home and the strength of a community."}</p>
              <p>{de ? "Denn manchmal kommt es bei der Suche nach einem Zuhause genauso auf die Menschen an wie auf den Ort." : "Because sometimes, finding a home is as much about the people as it is about the place."}</p>
            </div>
          </div>
        </section>

        <section id="trust" lang={de ? "de" : "en"} aria-labelledby="about-trust" className="scroll-mt-6">
          <h2 id="about-trust" className="v6-h1 text-center text-petrol">{de ? "Eine Gemeinschaft, die auf Vertrauen baut." : "A community built on trust."}</h2>
          <ul className="mt-6 grid gap-x-8 gap-y-6 md:grid-cols-2 lg:gap-x-14 lg:gap-y-8">
            {TRUST.map(([heading, copy, icon]) => (
              <li key={heading[0]} className="grid grid-cols-[4.5rem_minmax(0,1fr)] items-start gap-x-3 md:row-span-2 md:grid-cols-[5.375rem_minmax(0,1fr)] md:grid-rows-subgrid md:gap-x-4 md:gap-y-1">
                <Image src={icon} width={86} height={86} alt="" className="size-[4.5rem] md:row-span-2 md:size-[5.375rem]" />
                <div className="md:contents">
                  <h3 className={editorialSubheading}>{heading[language]}</h3>
                  <p className={`max-w-[52ch] max-md:mt-1 ${editorialBody}`}>{copy[language]}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section lang={de ? "de" : "en"} aria-labelledby="about-how-it-works" className="text-center">
          <h2 id="about-how-it-works" className="v6-h1 text-petrol">{de ? "So funktioniert’s." : "How it works."}</h2>
          <ol className="mt-6 grid gap-x-8 gap-y-5 md:grid-cols-3 md:gap-y-1 lg:gap-x-12">
            {(de ? [
              ["Werde Teil der Gemeinschaft.", "Lass dich von einem Mitglied einladen und bewirb dich bei SimbaCasa."],
              ["Finde oder teile ein Zuhause", "Entdecke Wohnangebote, veröffentliche ein Gesuch oder teile dein eigenes Zuhause."],
              ["Nimm Kontakt auf.", "Vereinbart die Details eures Aufenthalts direkt miteinander."],
            ] : [
              ["Join the community.", `Receive an invitation from an existing member and apply to join. ${applicationIntroduction.review}`],
              ["Find or share a home.", "Discover homes, publish your own offer or let the community know what you're looking for."],
              ["Get in touch.", "Arrange the details of your stay directly with each other."],
            ]).map(([title, detail]) => <li key={title} className="md:row-span-2 md:grid md:grid-rows-subgrid">
              <h3 className={editorialSubheading}>{title}</h3>
              <p className={`mx-auto max-w-[52ch] max-md:mt-1 ${editorialBody}`}>{detail}</p>
            </li>)}
          </ol>
        </section>

        <section aria-labelledby="about-membership" className="text-center">
          <Image src="/about/friends-building-together.webp" width={1536} height={1024}
            sizes="(max-width: 767px) 200px, 250px" alt=""
            className="mx-auto mb-1 h-auto w-[200px] md:w-[250px]" />
          <h2 id="about-membership" className="v6-h1 mx-auto text-balance text-petrol !text-[clamp(1.65rem,1.4rem+1.05vw,2.2rem)]">
            {de ? "Jeder Beitrag zählt." : "Every contribution counts."}
          </h2>
          <div className={`mx-auto mt-4 max-w-[43rem] space-y-3 lg:max-w-[39rem] ${editorialBody}`}>
            <p>{de ? "Wir möchten, dass SimbaCasa unabhängig, fair und zugänglich bleibt." : "We want SimbaCasa to remain independent, fair and accessible."}</p>
            <p>{de ? "Sobald deine Bewerbung angenommen wurde, kannst du selbst entscheiden, wie du zu SimbaCasa beiträgst. Als Mitglied kannst du auch ohne Jahresbeitrag Wohnangebote entdecken und mit anderen in Kontakt treten."
              : "Once your application has been approved, you can choose how you contribute to SimbaCasa. As a member, you can discover homes and connect with others without an annual contribution."}</p>
            <p>{de ? `Wenn du eigene Angebote oder Gesuche veröffentlichen möchtest, beginnen die Jahresbeiträge bei ${annualAmount}. Wer sich für einen Jahresbeitrag entscheidet, erhält unabhängig von der Höhe dieselben Vorteile.`
              : `If you would like to publish your own offers or searches, annual contributions start at ${annualAmount}. Everyone who chooses an annual contribution receives the same benefits, regardless of the amount.`}</p>
            {freePosting && <p>{freePosting}</p>}
            <p>{de ? "Wir verlangen keine Provision auf eure Miete. Eure Beiträge helfen uns, SimbaCasa zu betreuen und weiterzuentwickeln." : "We don't take a commission on your rent. Your contributions help us look after and continue developing SimbaCasa."}</p>
          </div>
          <Link href={de ? "/membership?lang=de" : "/membership"} className="btn mt-5 min-h-11 !rounded-none !border-petrol bg-[var(--pastel-seafoam,#a8cdc0)] text-petrol hover:bg-petrol-tint">{de ? "So funktioniert die Mitgliedschaft" : "How membership works"}</Link>
          <Image src="/about/shared-home-shoes.webp" width={1774} height={887}
            sizes="(max-width: 767px) 168px, 200px" alt=""
            className="mx-auto mt-7 block h-auto w-[168px] md:w-[200px]" />
        </section>
      </div>
    </div>
  );
}
