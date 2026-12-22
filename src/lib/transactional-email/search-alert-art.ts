import scenes from "@/components/noticeglobe/illustrations.json";
import { noticeGlobeCityKey } from "../noticeglobe-featured";
import type { SearchAlertMessage } from "../search-alert-message";

export function searchAlertPanorama(message: SearchAlertMessage) {
  const first = message.listings[0];
  const scene = first && message.listings.every(item => item.city === first.city && item.country === first.country)
    ? scenes.find(item => (!first.country || item.country === first.country)
      && noticeGlobeCityKey(first.city, item.country) === noticeGlobeCityKey(item.city, item.country))
    : undefined;
  if (!scene) return { file: "search-alert-noticeglobe.png", alt: "The SimbaCasa NoticeGlobe" };
  return {
    file: scene.art === 1 ? "search-alert-berlin.png" : `search-alert-city-${scene.art}.png`,
    alt: `Pixel-art panorama of ${scene.city}`,
  };
}
