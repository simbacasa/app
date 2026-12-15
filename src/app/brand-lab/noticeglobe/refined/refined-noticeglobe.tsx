import { notFound } from "next/navigation";
import { HomeRow } from "@/components/v6/home-row";
import { PersonRow } from "@/components/v6/person-row";
import { NoticeGlobe } from "../noticeglobe";
import { cities, reviewDates, sampleActivity } from "../data";

type SearchParams = { lang?: string; city?: string; state?: string; marker?: string; globePalette?: string; offerLayout?: string; imageCase?: string };
export async function RefinedNoticeGlobe({ searchParams, inHomepage = false }: {
  searchParams: Promise<SearchParams>;
  inHomepage?: boolean;
}) {
  if (process.env.NODE_ENV !== "development" || process.env.VERCEL_ENV === "production") notFound();
  const { lang, city, state, marker, globePalette, offerLayout, imageCase } = await searchParams;
  const locale = lang === "de" ? "de" : "en";
  const automatic = inHomepage && !city && state !== "empty" && state !== "unavailable";
  const selected = cities.findIndex(place => place.name.toLowerCase() === (automatic ? "berlin" : city?.toLowerCase()));
  const cards = Object.fromEntries(sampleActivity.map((item, index) => {
    const place = cities[item.city];
    const { startDay, endDay } = reviewDates(index);
    const cents = Number(item.price.match(/\d+/)?.[0]) * 100;
    const href = `/brand-lab/noticeglobe/listing/${item.id}?review=1&lang=${locale}`;
    return [item.id, item.kind === "home"
      ? <HomeRow key={item.id} locale={locale} discovery href={href} homepageHost={{ name: ["Mira", "Jonah", "Ari"][index % 3], image: "/samples/portrait-street.jpg", id: item.id, idChecked: true, pledged: false, contactable: false }} verified home={{
          id: index, title: imageCase === "long" ? "A quiet room in a sunny shared flat with a reading nook, balcony and space to work" : item.title,
          area: place.name, coverPhotoKey: imageCase === "missing" ? null : item.image.slice(1),
          pricePerNightCents: cents, priceNightCents: cents, priceWeekCents: null, priceMonthCents: null,
          blocks: [{ startDay, endDay }, ...(imageCase === "long"
            ? [{ startDay: endDay + 4, endDay: endDay + 14 }, { startDay: endDay + 20, endDay: endDay + 28 }] : [])], tentativeDays: [], currency: "EUR", roomType: index % 2 ? "whole_flat" : "shared", createdAt: 0,
        }} />
      : <PersonRow key={item.id} locale={locale} discovery homepage href={href} verified
          viewer={{ memberStatus: "member", isBanned: false, isAdmin: false }}
          member={{ id: item.id, name: item.title, image: imageCase === "missing" ? null : item.image, idChecked: true, contactable: false }}
          request={{
            id: index, city: place.name, areas: [], checkIn: startDay, checkOut: endDay, requestedPeriods: null, coveredPeriods: null,
            datesFlexible: index % 2 === 0, roomType: index % 3 ? "whole_flat" : "either",
            maxBudgetCents: cents, budgetPeriod: "month", currency: "EUR",
          }} />];
  }));
  return <div data-offer-layout={offerLayout === "vertical" ? "vertical" : undefined}><NoticeGlobe de={locale === "de"} review={{ cards, selected, state, automatic, markerSize: marker === "24" ? 24 : marker === "32" ? 32 : 28, previousMarkers: marker === "previous", palette: globePalette === "current" || globePalette === "pastel" || globePalette === "flat" ? globePalette : "rim", inHomepage }} /></div>
}
