import Image from "next/image";
import { noticeGlobeCityKey } from "@/lib/noticeglobe-featured";
import { cityCharacters } from "./character-assignments";
import illustrations from "./illustrations.json";
import { cardPhotoAspect, cardPhotoFrame, polaroidGridCard } from "@/components/v6/polaroid";
import styles from "./noticeglobe.module.css";

type Category = "home" | "search";
type Place = { name: string; country: string };

const homes = illustrations.map(scene => ({
  ...scene, english: scene.home, german: scene.de.home,
}));
const seekers = illustrations.flatMap(scene => scene.traveller && scene.de.seeker
  ? [{ ...scene, english: [scene.traveller[0], scene.traveller[1]], german: [scene.traveller[0], scene.de.seeker] }]
  : []);

function fallbackScene<T extends { country: string }>(catalogue: readonly T[], place: Place, key: string) {
  const sameCountry = catalogue.filter(scene => scene.country === place.country);
  const pool = sameCountry.length ? sameCountry : catalogue;
  let hash = 0;
  for (const character of `${place.country}/${key.slice(place.country.length + 1)}`) hash = (Math.imul(hash, 31) + character.charCodeAt(0)) >>> 0;
  return pool[hash % pool.length];
}

export function illustratedScene(place: Place, category: Category, de: boolean) {
  const key = noticeGlobeCityKey(place.name, place.country);
  const home = homes.find(scene => noticeGlobeCityKey(scene.city, scene.country) === key)
    ?? fallbackScene(homes, place, key);
  const assigned = cityCharacters(home.city, home.country);
  const host = seekers.find(scene => scene.art === assigned.host) ?? fallbackScene(seekers, place, key);
  const seeker = category === "search"
    ? seekers.find(scene => scene.art === assigned.seeker && scene.art !== host.art)
      ?? fallbackScene(seekers.filter(scene => scene.art !== host.art), place, key)
    : undefined;
  const scene = seeker ?? home;
  const [title, caption] = de ? scene.german : scene.english;
  return { title, caption, art: scene.art, host: { title: host.english[0], art: host.art } };
}

export function IllustratedCard({ place, category, de }: { place: Place; category: Category; de: boolean }) {
  const { title, caption, art, host } = illustratedScene(place, category, de);
  const home = category === "home";
  const alt = home
    ? de ? "Fiktiver Innenraum in Pixeloptik mit dem SimbaCasa-Löwen" : "Fictional pixel-art interior with the SimbaCasa lion"
    : de ? "Fiktive Reisefigur in einer Alltagsszene in Pixeloptik" : "Fictional traveller in an everyday pixel-art scene";
  return <article data-discovery-card={home ? "offer" : "search"} data-illustrated-card
    className={`${polaroidGridCard} relative !pb-2 sm:!pb-2 ${styles.illustratedCard}`}>
    <div className={cardPhotoFrame}>
      <div className={`relative overflow-hidden ${home ? cardPhotoAspect : "aspect-square"}`}>
        <Image fill unoptimized draggable={false} src={`/brand/noticeglobe/illustrations/${home ? "home" : "traveller"}-${art}.webp`}
          alt={alt} className={styles.illustratedImage} />
      </div>
    </div>
    <div lang={de ? "de" : "en"} data-postcard-copy className="min-w-0 self-center break-words">
      <div className="pt-2">
        <h4 className={`public-card-title ${home ? "text-petrol-deep" : "text-[#99613D]"}`}>{title}</h4>
        <p className="mt-1 text-sm text-ink-muted">{caption}</p>
      </div>
      {home && <div data-postcard-meta className="mt-2 flex items-center gap-2 text-sm text-petrol">
        <Image unoptimized draggable={false} src={`/brand/noticeglobe/illustrations/traveller-${host.art}.webp`}
          alt="" width={32} height={32} className={`${styles.illustratedImage} shrink-0 border border-line`} />
        <span>{host.title}</span>
      </div>}
    </div>
  </article>;
}
