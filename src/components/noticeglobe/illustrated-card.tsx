import { ProfileSticker } from "@/components/profile-sticker";
import { stickerColours, type StickerPreferences } from "@/lib/profile-sticker";
import { profileStickerFrame } from "@/components/v6/polaroid";
import Image from "next/image";
import { noticeGlobeCityKey } from "@/lib/noticeglobe-featured";
import { cityCharacters } from "./character-assignments";
import illustrations from "./illustrations.json";
import { cardPhotoAspect, polaroidGridCard } from "@/components/v6/polaroid";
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

const characterColours = Object.keys(stickerColours) as StickerPreferences["colour"][];

function characterSticker(art: string): StickerPreferences {
  const number = Number(art.match(/\d+/)?.[0] ?? 1);
  return { colour: characterColours[(number - 1 + characterColours.length) % characterColours.length], pattern: "plain" };
}

export function IllustratedCard({ place, category, de }: { place: Place; category: Category; de: boolean }) {
  const { title, caption, art, from, host } = illustratedScene(place, category, de);
  const home = category === "home";
  const alt = de ? "Fiktiver Innenraum als Bleistiftillustration" : "Graphite illustration of a fictional home";
  const label = de
    ? (home ? "Ein erfundenes Zuhause" : "Eine erfundene Wohnsuche")
    : (home ? "An imagined home" : "An imagined home search");
  return <article data-discovery-card={home ? "offer" : "search"} data-illustrated-card
    className={`${home ? polaroidGridCard : profileStickerFrame} relative !pb-2 sm:!pb-2 ${styles.illustratedCard}`}>
    {home ? <div data-postcard-media className="w-full p-[5px] sm:p-2">
      <div className={`relative overflow-hidden ${cardPhotoAspect}`}>
        <Image fill unoptimized draggable={false} src={`/brand/noticeglobe/illustrations/home-${art}.webp`}
          alt={alt} className={styles.editorialHomeImage} />
      </div>
    </div> : <div data-postcard-sticker className="p-2"><ProfileSticker size="medium" singleLineName name={title}
      image={`/brand/noticeglobe/illustrations/${art}.webp`} preferences={characterSticker(String(art))} /></div>}
    <div lang={de ? "de" : "en"} data-postcard-copy className="min-w-0 self-center break-words">
      <div className="pt-2">
        {home && <h4 className="public-card-title text-petrol-deep">{title}</h4>}
        {from && <h4 className="public-card-title text-petrol-deep">{de ? `Aus ${from}` : `From ${from}`}</h4>}
        <p className="mt-1 text-sm text-ink-muted">{caption}</p>
        <p className="mt-1 text-sm italic text-petrol">{label}</p>
      </div>
      {home && <div data-postcard-meta className="flex items-center">
        <ProfileSticker size="compact" name={host.title} image={`/brand/noticeglobe/illustrations/${host.art}.webp`}
          preferences={characterSticker(host.art)} />
      </div>}
    </div>
  </article>;
}
