import type { ReactNode } from "react";
import { ProfileSticker } from "@/components/profile-sticker";
import { HomeRow } from "@/components/v6/home-row";
import { canSeeNames } from "@/lib/access";
import { advertisedPrice } from "@/lib/accommodation-cost";
import type { ExploreHome } from "@/lib/explore";
import { homeSpot, searchSpots, type GlobePlace, type MapSpot } from "@/lib/explore-map";
import { countryName } from "@/lib/explore-locations";
import { noticeboardNeighbourhood } from "@/lib/noticeboard-search";
import type { GlobeDestination } from "@/lib/noticeglobe-destinations";
import { noticeGlobeCityKey } from "@/lib/noticeglobe-featured";
import { photoUrl } from "@/lib/photos";
import type { listMemberSearches } from "@/lib/requests";
import type { ResultHost } from "@/lib/search";
import type { MapPost } from "./explore-map";

type Cards = readonly { key: number; card: ReactNode }[];
type Searches = Awaited<ReturnType<typeof listMemberSearches>>;
type Locale = "en" | "de";

/** `hosts`: only for viewers who may see who posted what. `outside`: towns around the chosen city keep their own name instead of a neighbourhood's. */
export function homePosts(cards: Cards, homes: readonly ExploreHome[], outside: (place: { city: string; country: string }) => boolean, locale: Locale, photos: ReadonlyMap<number, string[]>, hosts: ReadonlyMap<number, ResultHost>): MapPost[] {
  const byId = new Map(homes.map(home => [home.id, home]));
  return cards.flatMap(({ key, card }) => {
    const home = byId.get(key);
    if (!home) return [];
    const spot = homeSpot(home);
    const host = hosts.get(key);
    const name = host?.name?.trim();
    return [{
      id: key, title: home.title, spots: spot ? [outside(home) ? { ...spot, name: home.city, outside: true } : spot] : [],
      // Just the amount, so it fits below a small photo. The card says what it is for.
      price: advertisedPrice(home, home.currency, locale).text?.split(" / ")[0].replace(/ total$/, ""),
      photo: home.coverPhotoKey && photoUrl(home.coverPhotoKey, 400),
      card: <>
        {card ?? <HomeRow home={{ ...home, photoKeys: photos.get(key) }} locale={locale} />}
        {name && <ProfileSticker size="compact" name={name} image={host?.image} preferences={host?.profileSticker} />}
      </>,
    }];
  });
}

export function searchPosts(cards: Cards, searches: Searches, viewer: Parameters<typeof canSeeNames>[0], districts: ReadonlySet<string>, outside: (place: { city: string; country: string }) => boolean, locale: Locale): MapPost[] {
  const byId = new Map(searches.map(search => [search.request.id, search]));
  const named = canSeeNames(viewer);
  return cards.flatMap(({ key, card }) => {
    const search = byId.get(key);
    if (!search) return [];
    const { request, member } = search;
    const picked = (spot: MapSpot) => !districts.size || districts.has(noticeboardNeighbourhood(spot.name));
    const name = (named && member.name?.trim()) || (locale === "de" ? "Ein Mitglied" : "A member");
    return [{
      id: key, title: name, spots: searchSpots({ ...request, areas: request.areas }).filter(spot => spot.kind === "town" || picked(spot))
        .map(spot => outside(request) ? { ...spot, name: request.city, outside: true } : spot), card,
      person: { name, image: named ? member.image : null, sticker: named ? member.profileSticker : null },
    }];
  });
}

/** The globe's places with what fits the filters, most posts first. */
export function globePlaces(posts: readonly { city: string; country: string; lat: number; lng: number }[], hubs: readonly GlobeDestination[],
  href: (change: Record<string, string>) => string, locale: Locale): GlobePlace[] {
  const places = new Map<string, GlobePlace>();
  for (const post of posts) {
    const hub = hubs.find(place => place.locations.some(location => location.country === post.country
      && location.names.some(name => name.toLowerCase() === post.city.toLowerCase())));
    const { name, country, lat, lng } = hub ?? { ...post, name: post.city };
    const key = noticeGlobeCityKey(name, country);
    const place = places.get(key);
    if (place) { place.count++; continue; }
    places.set(key, { name, label: name, lat, lng, count: 1, href: href({
      boardCity: name, boardCountry: country, boardLat: String(lat), boardLng: String(lng), ...(hub ? { boardDestination: "1" } : {}),
    }) });
  }
  const list = [...places.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
  // Two places with the same name need their country.
  for (const [key, place] of places) if (list.some(other => other !== place && other.name === place.name)) place.label = `${place.name}, ${countryName(key.slice(0, 2), locale)}`;
  return list;
}
