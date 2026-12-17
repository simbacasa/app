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
    ["Knowing who you're sharing with.", "Wissen, mit wem du dein Zuhause teilst."],
    ["Every member goes through an identity check as part of the application process before their account is activated.", "Alle Mitglieder bestätigen ihre Identität im Rahmen der Bewerbung, bevor ihr Konto aktiviert wird."],
    "/landing/trust-identity-card.png",
    "bg-[color-mix(in_srgb,var(--pastel-seafoam,#a8cdc0)_55%,var(--color-background))]",
  ],
  [
    ["Creating a connection.", "Miteinander ins Gespräch kommen."],
    ["Personal profiles and direct conversations give you a glimpse of the people behind the posts. You decide who you feel comfortable sharing with.", "Persönliche Profile und direkte Gespräche geben dir einen Eindruck davon, wer hinter den Beiträgen steckt. Du entscheidest, mit wem du gerne ein Zuhause teilst."],
    "/landing/community-together.png",
    "bg-[var(--pastel-butter,#f4dfa1)]",
  ],
  [
    ["Keeping rent fair.", "Auf faire Mieten achten."],
    ["We believe in fair rents and transparent conditions. Members can flag overpriced offers for our team to review.", "Wir setzen uns für faire Mieten und transparente Bedingungen ein. Mitglieder können überteuerte Angebote melden, damit unser Team sie prüft."],
    "/landing/community-key.png",
    "bg-[var(--pastel-butter,#f4dfa1)]",
  ],
  [
    ["Looking out for each other.", "Aufeinander achten."],
    ["If something doesn't feel right, reach out to us. We all have a part to play in caring for our community.", "Wenn sich etwas für dich nicht richtig anfühlt, melde dich bei uns. Wir alle können dazu beitragen, dass es unserer Community gut geht."],
    "/landing/trust-hand-and-heart.png",
    "bg-[color-mix(in_srgb,var(--pastel-peach,#eac1a5)_55%,var(--color-background))]",
  ],
] as const;

const sofaPreview = "/landing/about-preview/retro-sofa-1200.webp";

export default async function AboutPage({ searchParams }: { searchParams: Promise<{ lang?: string }> }) {
  const de = (await searchParams).lang === "de";
  const language = de ? 1 : 0;
  const showSofa = process.env.NODE_ENV === "development"
    && existsSync(join(process.cwd(), "public", sofaPreview));
  return (
    <div lang={de ? "de" : "en"} className="mx-auto max-w-6xl px-5 pt-4 lg:px-6">
      <HistoryBack fallback={de ? "/?lang=de" : "/"} />
      <div className="mt-5 space-y-10 lg:mt-8 lg:space-y-12">
        <section aria-labelledby="about-story" className="grid items-center gap-6 md:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:gap-16">
          <div>
            <p className="font-retro text-xl text-petrol">Born in Berlin.</p>
            <h1 id="about-story" className="v6-display mt-2 text-balance text-petrol">{de ? "Eine gemeinsame Idee von Zuhause." : "A shared idea of home."}</h1>
            <div className="mt-4 max-w-[55ch] space-y-3 text-pretty leading-relaxed text-ink-soft">
              <p>{de ? "SimbaCasa begann mit einer einfachen Idee: Wie wäre es, wenn wir über eine Gemeinschaft ein Zuhause finden könnten?" : "SimbaCasa began with a simple idea: what if finding a home could happen through a community rather than an anonymous marketplace?"}</p>
              <p>{de ? "Aus einer kleinen Berliner Gruppe wurde eine Gemeinschaft von Tausenden, die einander ihre Türen öffnen und sich bei der Wohnungssuche helfen." : "What started as a small group in Berlin grew organically into a community of thousands, opening their doors and helping each other find a place to stay."}</p>
              <p>{de ? "Wir möchten es leichter machen, ein Zuhause zu finden und zu teilen, und dabei den Zusammenhalt bewahren, der uns zusammengebracht hat." : "We want to make it easier to find and share homes, build trust and give the community room to grow. Along the way, we want to keep the spirit that brought us together."}</p>
            </div>
          </div>
          <figure className="min-w-0 px-1 md:-translate-y-3">
            <div className="landing-polaroid">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {showSofa ? <img
                src={sofaPreview}
                srcSet={`/landing/about-preview/retro-sofa-640.webp 640w, ${sofaPreview} 1200w`}
                sizes="(min-width: 72rem) 490px, (min-width: 48rem) 46vw, calc(100vw - 3.5rem)"
                width={1200}
                height={775}
                style={{ aspectRatio: "auto", height: "auto" }}
                alt={de ? "Drei Freunde entspannen auf einem roten Sofa in einem Wohnzimmer im Retro-Stil." : "Three friends relaxing on a red sofa in a retro living room."}
              /> : <img src={SAMPLES.cooking.src} alt={de ? "Freunde kochen gemeinsam in einer Wohnung." : SAMPLES.cooking.alt} />}
            </div>
            {!showSofa && <figcaption className="mt-3 text-center text-xs text-ink-muted">{de ? "Beispielfoto zur Illustration." : "Sample photograph for illustration."}</figcaption>}
          </figure>
        </section>

        <section aria-labelledby="about-spirit" className="flex flex-col items-start gap-4 bg-[#f4e6bc] px-5 py-5 sm:flex-row sm:items-center sm:gap-8 sm:px-7 sm:py-7 lg:gap-12 lg:px-10">
          <LionSeal size={152} label={de ? "Der SimbaCasa-Löwe" : "The SimbaCasa lion"} className="!size-24 sm:!size-32 lg:!size-40" />
          <div>
            <h2 id="about-spirit" className="v6-h1 text-balance text-petrol">{de ? "Was SimbaCasa ausmacht." : "The spirit of SimbaCasa."}</h2>
            <div className="mt-3 max-w-prose space-y-2 text-pretty leading-relaxed text-ink-muted">
              <p>{de ? "Löwen leben im Rudel. Sie passen aufeinander auf und sind gemeinsam stärker." : "Lions live in prides. They look out for one another and find strength in being together."}</p>
              <p>{de ? "Unser Löwe mit seiner Sonnenmähne verbindet zwei Dinge, die uns wichtig sind: die Wärme eines Zuhauses und die Kraft einer Gemeinschaft." : "Our lion, with its mane of sun rays, brings together two things we believe in: the warmth of a home and the strength of a community."}</p>
              <p>{de ? "Beides gehört zum Kern von SimbaCasa." : "Both are at the heart of SimbaCasa."}</p>
            </div>
          </div>
        </section>

        <section id="trust" lang={de ? "de" : "en"} aria-labelledby="about-trust" className="scroll-mt-6">
          <h2 id="about-trust" className="v6-h1 text-petrol">{de ? "Eine Gemeinschaft, die auf Vertrauen baut." : "A community built on trust."}</h2>
          <ul className="mt-5 grid gap-5 md:grid-cols-2 md:gap-x-8 lg:gap-x-16 lg:gap-y-6">
            {TRUST.map(([heading, copy, icon, backdrop]) => (
              <li key={heading[0]} className="grid grid-cols-[3.25rem_minmax(0,1fr)] items-start gap-x-3 md:grid-cols-[4rem_minmax(0,1fr)] md:gap-x-4">
                <span className={`grid size-[3.25rem] place-items-center md:size-16 ${backdrop}`}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={icon} width={56} height={56} alt="" className="size-[2.75rem] md:size-14 [image-rendering:pixelated]" />
                </span>
                <div>
                  <h3 className="display text-xl leading-snug text-petrol">{heading[language]}</h3>
                  <p className="mt-1 max-w-[52ch] text-pretty text-[0.9375rem] leading-relaxed text-ink-soft">{copy[language]}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section lang={de ? "de" : "en"} aria-labelledby="about-how-it-works" className="text-center md:text-left">
          <h2 id="about-how-it-works" className="v6-h1 text-petrol">{de ? "So funktioniert’s." : "How it works."}</h2>
          <ol className="mt-5 grid gap-5 md:mt-4 md:grid-cols-3 md:gap-4">
            {(de ? [
              ["Werde Teil der Gemeinschaft", "Bewirb dich über eine Einladung und bestätige deine Identität, um Teil von SimbaCasa zu werden."],
              ["Finde oder teile ein Zuhause", "Entdecke Wohnungsangebote, veröffentliche ein Gesuch oder biete dein eigenes Zuhause an."],
              ["Vernetze dich direkt", "Lerne andere Mitglieder kennen und vereinbart euren Aufenthalt direkt miteinander."],
            ] : [
              ["Join the community", "Apply through an invitation and complete your identity verification to become part of SimbaCasa."],
              ["Find or share a home", "Explore home offers, publish a search or offer your own place."],
              ["Connect directly", "Get to know other members and arrange your stay directly with each other."],
            ]).map(([title, detail]) => <li key={title}>
              <h3 className="display text-xl text-petrol">{title}</h3>
              <p className="mt-1 text-sm text-ink-muted max-md:mx-auto max-md:max-w-[34ch] max-md:text-balance">{detail}</p>
            </li>)}
          </ol>
        </section>

        <section aria-labelledby="about-membership" className="text-center">
          <h2 id="about-membership" className="v6-h1 mx-auto max-w-[26ch] text-balance text-petrol">{de ? "Ein bisschen von allen, ein besserer Ort für alle." : "A little from everyone, a better place for all."}</h2>
          <p className="mx-auto mt-3 max-w-[55ch] text-pretty leading-relaxed text-ink-muted">
            {de ? "Bewerben und öffentliches Stöbern sind kostenlos. Nach der Zusage und der Aktivierung deines Kontos kannst du andere Mitglieder direkt kontaktieren, auch ohne Jahresmitgliedschaft zum Veröffentlichen. Mitgliedsbeiträge helfen uns, SimbaCasa unabhängig und zugänglich zu halten."
              : "Applying and public browsing are free. After approval and account activation, you can contact other members directly without an annual publishing membership. Contributions help us keep SimbaCasa independent and accessible."}
          </p>
          <Link href={de ? "/membership?lang=de" : "/membership"} className="btn mt-4 min-h-11 !rounded-none !border-petrol bg-[var(--pastel-seafoam,#a8cdc0)] text-petrol hover:bg-petrol-tint">{de ? "So funktioniert die Mitgliedschaft" : "How membership works"}</Link>
        </section>
      </div>
    </div>
  );
}
