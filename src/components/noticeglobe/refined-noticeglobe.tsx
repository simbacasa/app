import { notFound } from "next/navigation";
import { HomeRow } from "@/components/v6/home-row";
import { PersonRow } from "@/components/v6/person-row";
import { NoticeGlobe } from "./noticeglobe";
import { cities, reviewDates, sampleActivity } from "./fixtures";
import type { View } from "./projection";

type SearchParams = { lang?: string; city?: string; state?: string; marker?: string; globePalette?: string; offerLayout?: string; imageCase?: string; atmosphere?: string; utc?: string; orientation?: string; night?: string; still?: string };
export async function RefinedNoticeGlobe({ searchParams, inHomepage = false }: {
  searchParams: Promise<SearchParams>;
  inHomepage?: boolean;
}) {
  if (process.env.NODE_ENV !== "development" || process.env.VERCEL_ENV === "production") notFound();
  const { lang, city, state, marker, globePalette, offerLayout, imageCase, atmosphere, utc, orientation, night, still } = await searchParams;
  const mode = atmosphere === "daylight" || atmosphere === "thread" ? atmosphere : atmosphere === "original" ? atmosphere : undefined;
  const time = utc && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(utc) ? Date.parse(`${utc}Z`) : NaN;
  const orientations: Record<string, View> = {
    europe: { lat: 41, lng: 13.405 },
    pacific: { lat: 10, lng: -160 },
    arctic: { lat: 72, lng: 20 },
  };
  const nightStyle = night === "previous" || night === "baseline" ? night : "refined";
  const view = orientation ? orientations[orientation] : undefined;
  const locale = lang === "de" ? "de" : "en";
  const automatic = inHomepage && !city && state !== "empty" && state !== "unavailable";
  const selected = cities.findIndex(place => place.name.toLowerCase() === (automatic ? "berlin" : city?.toLowerCase()));
  const cards = Object.fromEntries(sampleActivity.map((item, index) => {
    const place = cities[item.city];
    const { startDay, endDay } = reviewDates(index);
    const cents = Number(item.price.match(/\d+/)?.[0]) * 100;
    const href = `/brand-lab/noticeglobe/listing/${item.id}?review=1&lang=${locale}`;
    return [item.id, item.kind === "home"
      ? <HomeRow key={item.id} locale={locale} discovery href={href} homepageHost={{ name: ["Mira", "Jonah", "Ari"][index % 3], image: "/samples/portrait-street.jpg", id: item.id, idChecked: true, contactable: false }} home={{
          id: index, title: imageCase === "long" ? "A quiet room in a sunny shared flat with a reading nook, balcony and space to work" : item.title,
          area: place.name, coverPhotoKey: imageCase === "missing" ? null : item.image.slice(1),
          pricePerNightCents: cents, priceNightCents: cents, priceWeekCents: null, priceMonthCents: null,
          blocks: [{ startDay, endDay }, ...(imageCase === "long"
            ? [{ startDay: endDay + 4, endDay: endDay + 14 }, { startDay: endDay + 20, endDay: endDay + 28 }] : [])], tentativeDays: [], currency: "EUR", roomType: index % 2 ? "whole_flat" : "shared", createdAt: 0,
        }} />
      : <PersonRow key={item.id} locale={locale} discovery homepage href={href}
          viewer={{ memberStatus: "member", isBanned: false }}
          member={{ id: item.id, name: item.title, image: imageCase === "missing" ? null : item.image, idChecked: true, contactable: false }}
          request={{
            id: index, city: place.name, areas: [], checkIn: startDay, checkOut: endDay, requestedPeriods: null, coveredPeriods: null,
            datesFlexible: index % 2 === 0, roomType: index % 3 ? "whole_flat" : "either",
            maxBudgetCents: cents, budgetPeriod: "month", currency: "EUR",
          }} />];
  }));
  return <div key={`${mode}|${utc}|${orientation}|${nightStyle}|${still}`} data-offer-layout={offerLayout === "vertical" ? "vertical" : undefined}>
    {mode && <form className="mx-auto flex max-w-5xl flex-wrap items-end gap-3 px-4 py-4">
      <label className="text-sm">Atmosphere<select className="field" name="atmosphere" defaultValue={mode}>
        <option value="original">A · Original</option><option value="daylight">B · Day and night</option><option value="thread">C · Day and night with golden thread</option>
      </select></label>
      <label className="text-sm">UTC time<input className="field" type="datetime-local" name="utc" defaultValue={Number.isFinite(time) ? utc : undefined} /></label>
      <label className="text-sm">Orientation<select className="field" name="orientation" defaultValue={orientation ?? "europe"}>
        <option value="europe">Europe</option><option value="pacific">Pacific</option><option value="arctic">Arctic</option>
      </select></label>
      <label className="text-sm">Night treatment<select className="field" name="night" defaultValue={nightStyle}>
        <option value="previous">First daylight shading</option><option value="baseline">Before this refinement</option><option value="refined">Deeper night and brighter lights</option>
      </select></label>
      {still === "1" && <input type="hidden" name="still" value="1" />}
      <button className="btn btn-primary" type="submit">Show comparison</button>
    </form>}
    <NoticeGlobe de={locale === "de"} review={{ cards, selected, state, automatic, atmosphere: mode, night: nightStyle, still: still === "1", utc: Number.isFinite(time) ? time : undefined, view, markerSize: marker === "24" ? 24 : marker === "32" ? 32 : 28, previousMarkers: marker === "previous", palette: globePalette === "current" || globePalette === "pastel" || globePalette === "flat" ? globePalette : "rim", inHomepage }} /></div>
}
