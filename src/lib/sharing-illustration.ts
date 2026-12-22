import { destinationFor } from "./noticeglobe-destination-rules";
import { noticeGlobeCityKey } from "./noticeglobe-featured";
import illustrations from "@/components/noticeglobe/illustrations.json";

export const genericSharingArtwork = "/brand/noticeglobe/illustrations/home-1.webp";

export const illustratedOfferLabel = "Illustrated for now. No photo yet.";

function cityArtwork(city: string, country: string) {
  const match = illustrations.find(scene => (!country || scene.country === country)
    && noticeGlobeCityKey(scene.city, scene.country) === noticeGlobeCityKey(city, scene.country));
  return match && `/brand/noticeglobe/illustrations/home-${match.art}.webp`;
}

export function illustratedOfferArtwork(city = "", country = "") {
  return cityArtwork(city, country) ?? genericSharingArtwork;
}

export function sharingIllustration(post: { city: string; country: string }) {
  const place = destinationFor({ name: post.city, country: post.country, lat: 0, lng: 0 }, new Map(), false);
  return cityArtwork(post.city, post.country) ?? cityArtwork(place.name, place.country) ?? genericSharingArtwork;
}
