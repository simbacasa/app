import { ProfileSticker } from "@/components/profile-sticker";
import { legacyStickerColours, type StickerPreferences } from "@/lib/profile-sticker";
import { profileStickerFrame } from "@/components/v6/polaroid";
import Image from "next/image";
import { noticeGlobeCityKey } from "@/lib/noticeglobe-featured";
import { cityCharacters } from "./character-assignments";
import illustrations from "./illustrations.json";
import { cardPhotoAspect, cardPhotoFrame, polaroidGridCard } from "@/components/v6/polaroid";
import { ListingInfoIcon } from "@/components/listing-info-icon";
import styles from "./noticeglobe.module.css";

type Category = "home" | "search";
type Place = { name: string; country: string };

function fallbackScene<T extends { country: string }>(catalogue: readonly T[], place: Place, key: string) {
  const sameCountry = catalogue.filter(scene => scene.country === place.country);
  const pool = sameCountry.length ? sameCountry : catalogue;
  let hash = 0;
  for (const character of `${place.country}/${key.slice(place.country.length + 1)}`) hash = (Math.imul(hash, 31) + character.charCodeAt(0)) >>> 0;
  return pool[hash % pool.length];
}

export function illustratedDestination(name: string, country?: string) {
  const scene = illustrations.find(scene => (!country || scene.country === country)
    && noticeGlobeCityKey(scene.city, scene.country) === noticeGlobeCityKey(name, scene.country));
  return scene ? { name: scene.city, country: scene.country } : null;
}

export function illustratedScene(place: Place, category: Category, de: boolean) {
  const key = noticeGlobeCityKey(place.name, place.country);
  const home = illustrations.find(scene => noticeGlobeCityKey(scene.city, scene.country) === key)
    ?? fallbackScene(illustrations, place, key);
  const { host, seeker } = cityCharacters(home.city);
  const [title, caption] = de ? home.de.home : home.home;
  return {
    ...(category === "search"
      ? { title: seeker.name, caption: de ? seeker.captionDe : seeker.caption, art: seeker.id, from: seeker.homeCity }
      : { title, caption, art: home.art, from: undefined }),
    host: { title: host.name, art: host.id },
  };
}

const characterColours = Object.keys(legacyStickerColours) as StickerPreferences["colour"][];

function characterSticker(art: string): StickerPreferences {
  const number = Number(art.match(/\d+/)?.[0] ?? 1);
  return { colour: characterColours[(number - 1 + characterColours.length) % characterColours.length], pattern: "plain" };
}

type Example = { kind: string } & ({ detail: string } | { title: string; text: string; art: number });

/** `example` is the version in the walk: pinned, with a tab on top and its own words instead of the daydream line. */
export function IllustratedCard({ place, category, de, example }: { place: Place; category: Category; de: boolean; example?: Example }) {
  const scene = illustratedScene(place, category, de);
  const { from, host } = scene;
  const { title, art } = example && "title" in example ? example : scene;
  const text = !example ? scene.caption : "text" in example ? example.text : `${example.detail} ${scene.caption}`;
  const home = category === "home";
  const alt = de ? "Fiktiver Innenraum als Bleistiftillustration" : "Graphite illustration of a fictional home";
  return <article data-discovery-card={home ? "offer" : "search"} data-illustrated-card
    className={`${home ? polaroidGridCard : profileStickerFrame} ${example && !home ? "pinned-listing" : ""} relative !pb-2 sm:!pb-2 ${styles.illustratedCard}`}>
    {example && <p data-example-kind data-post-accent={home ? "offer" : "search"} className="font-retro">{example.kind}</p>}
    {home ? <div data-postcard-media className="w-full p-[5px] sm:p-2">
      <div className={`relative overflow-hidden ${cardPhotoAspect}`}>
        <Image fill unoptimized draggable={false} src={`/brand/noticeglobe/illustrations/home-${art}.webp`}
          alt={alt} className={styles.editorialHomeImage} />
      </div>
    </div> : <div data-postcard-sticker className="p-2"><ProfileSticker size="medium" name={title}
      image={`/brand/noticeglobe/illustrations/${art}.webp`} preferences={characterSticker(String(art))} /></div>}
    <div lang={de ? "de" : "en"} data-postcard-copy className="min-w-0 self-center break-words">
      <div className="pt-2">
        {home && <h4 className="public-card-title text-petrol-deep">{title}</h4>}
        {from && <h4 className="public-card-title text-petrol-deep">{de ? `Aus ${from}` : `From ${from}`}</h4>}
        <p className="mt-1 text-sm text-ink-muted">{text}</p>
        {!example && <p className="mt-1 text-sm italic text-petrol">{de ? "Ein kleiner Tagtraum." : "A little daydream."}</p>}
      </div>
      {home && <div data-postcard-meta className="flex items-center">
        <ProfileSticker size="compact" name={host.title} image={`/brand/noticeglobe/illustrations/${host.art}.webp`}
          preferences={characterSticker(host.art)} />
      </div>}
    </div>
  </article>;
}

const daydreamLines = {
  en: { label: "A little daydream.", place: "Somewhere in your imagination", room: "Room for one lion", dates: "Whenever you close your eyes", price: "Priceless",
    budgets: ["Up to three hugs / month", "Up to two songs and a pancake", "One good story / night"] },
  de: { label: "Ein kleiner Tagtraum.", place: "Irgendwo in deiner Fantasie", room: "Platz für einen Löwen", dates: "Immer wenn du die Augen schließt", price: "Unbezahlbar",
    budgets: ["Bis zu drei Umarmungen / Monat", "Bis zu zwei Lieder und ein Pfannkuchen", "Eine gute Geschichte / Nacht"] },
};

/** The same slots as on a real card, so the lines stay level on narrow columns. */
const lineSlots: Partial<Record<string, string>> = { armchair: "type", capacity: "capacity", dates: "dates" };

function DaydreamLine({ icon, children, accent = false }: { icon: React.ComponentProps<typeof ListingInfoIcon>["name"]; children: React.ReactNode; accent?: boolean }) {
  return <p data-card-slot={lineSlots[icon]} className={`flex min-w-0 items-start gap-1 text-sm ${accent ? "text-petrol" : "text-ink-muted"}`}>
    <ListingInfoIcon name={icon} /><span className={`min-w-0 ${accent ? "" : "pt-0.5"}`}>{children}</span>
  </p>;
}

/** Sits where a real card shows its amount, but only ever says something playful. */
function DaydreamPrice({ children }: { children: React.ReactNode }) {
  return <>
    <div data-card-slot="swap" />
    <p data-daydream-price className="mt-1 flex min-w-0 items-start gap-1 text-sm font-semibold text-ink">
      <ListingInfoIcon name="money" /><span className="min-w-0">{children}</span>
    </p>
  </>;
}

/**
 * The invented card between real ones on Explore. It borrows the layout of
 * HomeRow and PersonRow, so the photo frame, title and sticker line up, but it
 * never shows a real place, date, amount, link or contact button.
 */
export function ExploreDaydreamCard({ place, category, de }: { place: Place; category: Category; de: boolean }) {
  const { title, caption, art, from, host } = illustratedScene(place, category, de);
  const lines = daydreamLines[de ? "de" : "en"];
  const lang = de ? "de" : "en";
  // Every lion keeps its own budget.
  const budget = lines.budgets[Number(String(art).match(/\d+/)?.[0] ?? 0) % lines.budgets.length];
  if (category === "search") return <article lang={lang} data-discovery-card="search" data-illustrated-card
    className={`${profileStickerFrame} relative !pb-2 sm:!pb-2`}>
    <div className="px-2 pt-2">
      <ProfileSticker name={title} image={`/brand/noticeglobe/illustrations/${art}.webp`}
        preferences={characterSticker(String(art))} className="mx-auto max-w-40" />
    </div>
    <div className="min-w-0" data-seeker-copy>
      <h4 data-seeker-heading className="public-card-title flex min-w-0 items-start gap-1 text-petrol-deep">
        <ListingInfoIcon name="location" /><span className="min-w-0">{de ? `Aus ${from}` : `From ${from}`}</span>
      </h4>
      <div className="mt-1 flex flex-col gap-y-1">
        <DaydreamLine icon="preferences">{caption}</DaydreamLine>
        <DaydreamLine icon="dates" accent>{lines.dates}</DaydreamLine>
      </div>
      <DaydreamPrice>{budget}</DaydreamPrice>
      <p className="mt-1 text-sm italic text-petrol">{lines.label}</p>
    </div>
  </article>;

  return <article lang={lang} data-discovery-card="offer" data-illustrated-card
    className={`${polaroidGridCard} relative !pb-2 sm:!pb-2`}>
    <figure data-listing-artwork className={cardPhotoFrame}>
      <div className={`relative ${cardPhotoAspect}`}>
        <Image fill unoptimized draggable={false} src={`/brand/noticeglobe/illustrations/home-${art}.webp`}
          alt={de ? "Fiktiver Innenraum als Bleistiftillustration" : "Graphite illustration of a fictional home"}
          className={styles.editorialHomeImage} />
      </div>
      <figcaption className="flex h-11 items-center justify-center text-sm italic text-petrol">{lines.label}</figcaption>
    </figure>
    <div className="min-w-0 pt-2">
      <h4 className="public-card-title text-petrol-deep">{title}</h4>
      <div className="mt-1 flex flex-col gap-y-0.5">
        <DaydreamLine icon="location"><span className="whitespace-nowrap">{lines.place}</span></DaydreamLine>
        <DaydreamLine icon="armchair">{caption}</DaydreamLine>
        <DaydreamLine icon="capacity">{lines.room}</DaydreamLine>
      </div>
      <div className="mt-1"><DaydreamLine icon="dates" accent>{lines.dates}</DaydreamLine></div>
      <DaydreamPrice>{lines.price}</DaydreamPrice>
    </div>
    <div data-offer-footer className="mt-3 pb-2 pt-2">
      <div data-card-contact className="flex min-w-0 flex-col items-center gap-3 text-center">
        <span className="block w-24 max-w-full">
          <ProfileSticker size="compact" name={host.title} image={`/brand/noticeglobe/illustrations/${host.art}.webp`}
            preferences={characterSticker(host.art)} />
        </span>
      </div>
    </div>
  </article>;
}
