import Image from "next/image";
import { noticeGlobeCityKey } from "@/lib/noticeglobe-featured";
import { cityCharacters } from "./character-assignments";
import illustrations from "./illustrations.json";
import { cardPhotoAspect, cardPhotoFrame, polaroidGridCard } from "@/components/v6/polaroid";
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

export function IllustratedCard({ place, category, de }: { place: Place; category: Category; de: boolean }) {
  const { title, caption, art, from, host } = illustratedScene(place, category, de);
  const home = category === "home";
  const alt = home
    ? de ? "Fiktiver Innenraum als Bleistiftillustration" : "Graphite illustration of a fictional home"
    : de ? "Fiktiver SimbaCasa-Löwe in einer Alltagsszene in Pixeloptik" : "Fictional SimbaCasa lion in an everyday pixel-art scene";
  return <article data-discovery-card={home ? "offer" : "search"} data-illustrated-card
    className={`${polaroidGridCard} relative !pb-2 sm:!pb-2 ${styles.illustratedCard}`}>
    <div className={`w-full ${home ? "p-[5px] sm:p-2" : cardPhotoFrame}`}>
      {/* Lions are square; they sit centred in the same 4:3 frame as the rooms, at the same height. */}
      <div className={`relative overflow-hidden ${cardPhotoAspect}`}>
        <div className={home ? "absolute inset-0" : "absolute inset-y-0 left-1/2 aspect-square h-full -translate-x-1/2"}>
          <Image fill unoptimized draggable={false} src={`/brand/noticeglobe/illustrations/${home ? `home-${art}` : art}.webp`}
            alt={alt} className={home ? styles.editorialHomeImage : styles.illustratedImage} />
        </div>
      </div>
    </div>
    <div lang={de ? "de" : "en"} data-postcard-copy className="min-w-0 self-center break-words">
      <div className="pt-2">
        <h4 className={`public-card-title ${home ? "text-petrol-deep" : "text-[#99613D]"}`}>{title}</h4>
        {from && <p data-lion-from className="text-sm text-petrol">{de ? `Aus ${from}` : `From ${from}`}</p>}
        <p className="mt-1 text-sm text-ink-muted">{caption}</p>
      </div>
      {home && <div data-postcard-meta className="mt-2 flex items-center gap-2 text-sm text-petrol">
        <Image unoptimized draggable={false} src={`/brand/noticeglobe/illustrations/${host.art}.webp`}
          alt="" width={32} height={32} className={`${styles.illustratedImage} shrink-0 border border-line`} />
        <span>{host.title}</span>
      </div>}
    </div>
  </article>;
}
