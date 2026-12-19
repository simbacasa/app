import { HistoryBack } from "@/components/v6/history-back";
import Link from "next/link";
import { SAMPLES } from "@/components/v3/kit";
import { LionSeal } from "@/components/v6/lion-seal";
import { chargingHasStarted, publishingNow } from "@/lib/publishing-rights";
import { inFreeLaunch, JOINING_CENTS, launchWaiverAt } from "@/lib/community-activation-policy";
import { joiningCheckoutEnabled } from "@/lib/community-joining";
import { ANNUAL_CONTRIBUTION_EUROS } from "@/lib/membership-contribution";
import { currentUser } from "@/lib/session";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "About · SimbaCasa",
  description: "Born in Berlin, SimbaCasa is a home-sharing community with around 17,000 people. This website is our community’s new digital home.",
};

const TRUST = [
  [
    ["Knowing who you're sharing with.", "Wissen, mit wem du dein Zuhause teilst."],
    ["New members go through an application and identity verification process before joining our community.", "Wer neu dazukommt, bewirbt sich und bestätigt seine Identität, bevor das Konto aktiviert wird."],
    "/landing/trust-identity-card.png",
    "bg-[color-mix(in_srgb,var(--pastel-seafoam,#a8cdc0)_55%,var(--color-background))]",
  ],
  [
    ["People behind the posts.", "Die Menschen hinter den Beiträgen."],
    ["Get to know other members through their profiles and direct conversations. You decide who you feel comfortable sharing your home with.", "Persönliche Profile und direkte Gespräche geben dir einen Eindruck davon, wer hinter den Beiträgen steckt. Du entscheidest, mit wem du gerne ein Zuhause teilst."],
    "/landing/community-together.png",
    "bg-[var(--pastel-butter,#f4dfa1)]",
  ],
  [
    ["Keeping rent fair.", "Auf faire Mieten achten."],
    ["We believe in fair rents and transparent agreements. Members can report overpriced offers for our team to review.", "Wir setzen uns für faire Mieten und transparente Bedingungen ein. Mitglieder können überteuerte Angebote melden, damit unser Team sie prüft."],
    "/landing/community-key.png",
    "bg-[var(--pastel-butter,#f4dfa1)]",
  ],
  [
    ["Looking out for each other.", "Aufeinander achten."],
    ["Trust is something we build together. If something doesn't feel right, let us know.", "Vertrauen entsteht gemeinsam. Wenn sich etwas für dich nicht richtig anfühlt, sag uns Bescheid."],
    "/landing/trust-hand-and-heart.png",
    "bg-[color-mix(in_srgb,var(--pastel-peach,#eac1a5)_55%,var(--color-background))]",
  ],
] as const;

const editorialBody = "text-pretty text-[0.9375rem] leading-relaxed text-ink-soft";
const editorialSubheading = "display text-xl leading-snug text-petrol";

export default async function AboutPage({ searchParams }: { searchParams: Promise<{ lang?: string }> }) {
  const de = (await searchParams).lang === "de";
  const language = de ? 1 : 0;
  const now = publishingNow();
  const viewer = await currentUser().catch(() => null);
  const waived = inFreeLaunch(now) || Boolean(viewer && launchWaiverAt(viewer));
  const joiningAmount = new Intl.NumberFormat(de ? "de-DE" : "en-IE", {
    style: "currency", currency: "EUR", maximumFractionDigits: 0,
  }).format(JOINING_CENTS / 100);
  const joiningCopy = waived || !joiningCheckoutEnabled()
    ? de ? "Der Beitritt ist kostenlos." : "Joining the community is free."
    : de
      ? `Der Beitritt ist kostenlos. Wer möchte, kann einmalig etwas beitragen. Wir schlagen ${joiningAmount} vor.`
      : `Joining the community is free. If you’d like to contribute, we suggest a one-time contribution of ${joiningAmount}.`;
  const annualAmount = new Intl.NumberFormat(de ? "de-DE" : "en-IE", {
    style: "currency", currency: "EUR", maximumFractionDigits: 0,
  }).format(ANNUAL_CONTRIBUTION_EUROS.happy);
  const chargingStarted = chargingHasStarted(now);
  const freeLaunch = inFreeLaunch(now);
  const publishingCopy = de
    ? `${chargingStarted ? "" : freeLaunch ? "In den ersten sechs Wochen kannst du kostenlos veröffentlichen. Danach gilt: " : "Veröffentlichen ist derzeit kostenlos. Sobald die kostenpflichtige Mitgliedschaft beginnt, gilt: "}Wenn du eigene Angebote oder Gesuche veröffentlichen möchtest, kannst du einen Jahresbeitrag ab ${annualAmount} wählen. Alle erhalten dieselben Vorteile, unabhängig davon, wie viel sie beitragen.`
    : `${chargingStarted ? "" : freeLaunch ? "Publishing is free for the first six weeks. After that: " : "Publishing is currently free. When paid publishing begins: "}If you would like to publish your own offers or searches, you can choose an annual contribution starting at ${annualAmount}. Everyone receives the same membership benefits, regardless of how much they contribute.`;
  return (
    <div lang={de ? "de" : "en"} className="mx-auto max-w-6xl px-5 pt-4 lg:px-6">
      <HistoryBack fallback={de ? "/?lang=de" : "/"} />
      <div className="mt-5 space-y-10 pb-8 md:space-y-12 lg:mt-8 lg:pb-10">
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
            <div className="landing-polaroid">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={SAMPLES.dinner.src} alt={de ? "Freunde essen gemeinsam an einem Tisch in einer Wohnung." : SAMPLES.dinner.alt} />
            </div>
          </figure>
        </section>

        <section aria-labelledby="about-spirit" className="flex flex-col items-start gap-4 bg-[#f4e6bc] px-5 py-5 sm:flex-row sm:items-center sm:gap-8 sm:px-7 sm:py-7 lg:gap-12 lg:px-10">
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
          <h2 id="about-trust" className="v6-h1 text-petrol">{de ? "Eine Gemeinschaft, die auf Vertrauen baut." : "A community built on trust."}</h2>
          <ul className="mt-6 grid gap-x-8 gap-y-6 md:grid-cols-2 lg:gap-x-14 lg:gap-y-8">
            {TRUST.map(([heading, copy, icon, backdrop]) => (
              <li key={heading[0]} className="grid grid-cols-[3.25rem_minmax(0,1fr)] items-start gap-x-3 md:grid-cols-[4rem_minmax(0,1fr)] md:gap-x-4">
                <span className={`grid size-[3.25rem] place-items-center md:size-16 ${backdrop}`}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={icon} width={56} height={56} alt="" className="size-[2.75rem] md:size-14 [image-rendering:pixelated]" />
                </span>
                <div>
                  <h3 className={editorialSubheading}>{heading[language]}</h3>
                  <p className={`mt-1 max-w-[52ch] ${editorialBody}`}>{copy[language]}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section lang={de ? "de" : "en"} aria-labelledby="about-how-it-works" className="max-md:text-center">
          <h2 id="about-how-it-works" className="v6-h1 text-petrol">{de ? "So funktioniert’s." : "How it works."}</h2>
          <ol className="mt-6 grid gap-x-8 gap-y-5 md:grid-cols-3 md:gap-y-1 lg:gap-x-12">
            {(de ? [
              ["Werde Teil der Gemeinschaft", "Bewirb dich über unsere bestehende Telegram-Community oder lass dich persönlich von einem Mitglied einladen."],
              ["Finde oder teile ein Zuhause", "Entdecke Wohnangebote, veröffentliche ein Gesuch oder teile dein eigenes Zuhause."],
              ["Nimm Kontakt auf", "Nimm Kontakt zu anderen Mitgliedern auf und vereinbart die Details direkt miteinander."],
            ] : [
              ["Join the pride.", "Apply through our existing Telegram community or receive a personal invitation from a member."],
              ["Find or share a home.", "Discover homes, publish your own offer or let the community know what you're looking for."],
              ["Make a connection.", "Get in touch with other members and agree on the details directly with each other."],
            ]).map(([title, detail]) => <li key={title} className="md:row-span-2 md:grid md:grid-rows-subgrid">
              <h3 className={editorialSubheading}>{title}</h3>
              <p className={`max-w-[52ch] max-md:mx-auto max-md:mt-1 ${editorialBody}`}>{detail}</p>
            </li>)}
          </ol>
        </section>

        <section aria-labelledby="about-membership" className="text-center">
          <h2 id="about-membership" className="v6-h1 mx-auto text-balance text-petrol !text-[clamp(1.65rem,1.4rem+1.05vw,2.2rem)]">
            {de ? "Ein bisschen von allen," : "A little from everyone,"}<br />
            {de ? "ein besserer Ort für alle." : "a better place for all."}
          </h2>
          <div className={`mx-auto mt-4 max-w-[43rem] space-y-3 ${editorialBody}`}>
            <p>{de ? "Wir möchten, dass SimbaCasa unabhängig, fair und zugänglich bleibt." : "We want SimbaCasa to remain independent, fair and accessible."}</p>
            <p>{joiningCopy} {de ? "Sobald dein Konto aktiviert ist, kannst du ohne laufende Mitgliedschaft mit anderen Mitgliedern in Kontakt treten." : "Once your account is activated, you can connect with other members without an ongoing membership."}</p>
            <p>{publishingCopy}</p>
            <p>{de ? "Wir verlangen keine Provision auf eure Miete. Eure Beiträge helfen uns, SimbaCasa zu betreuen und weiterzuentwickeln." : "We don't take a commission on your rent. Your contributions help us look after and continue developing SimbaCasa."}</p>
          </div>
          <Link href={de ? "/membership?lang=de" : "/membership"} className="btn mt-5 min-h-11 !rounded-none !border-petrol bg-[var(--pastel-seafoam,#a8cdc0)] text-petrol hover:bg-petrol-tint">{de ? "So funktioniert die Mitgliedschaft" : "How membership works"}</Link>
        </section>
      </div>
    </div>
  );
}
