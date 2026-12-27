import Image from "next/image";
import Link from "next/link";
import { formatDay, formatRange } from "@/lib/dates";
import type { MemberArrangement } from "@/lib/home-sharing-experiences";
import { photoUrl } from "@/lib/photos";
import { ListingPhotograph, MissingListingPhotograph } from "./listing-photograph";
import { ProfileSticker } from "./profile-sticker";

const copy = {
  en: {
    heading: "Home sharing experiences", guide: "Move-in, move-out and handover",
    cancelled: "Cancelled", denied: "Didn’t take place", putBack: "Put dates back", outside: "Someone outside SimbaCasa", partlyCancelled: "Some dates cancelled", ended: "Stay ended", confirmed: "Confirmed",
    view: "View experience", open: "Open experience", from: "Move-in", until: "Move-out", unknown: "Dates not recorded",
  },
  de: {
    heading: "Erfahrungen beim Wohnen auf Zeit", guide: "Einzug, Auszug und Übergabe",
    cancelled: "Abgesagt", denied: "Hat nicht stattgefunden", putBack: "Termine wieder anbieten", outside: "Jemand außerhalb von SimbaCasa", partlyCancelled: "Einige Termine abgesagt", ended: "Aufenthalt beendet", confirmed: "Bestätigt",
    view: "Erfahrung ansehen", open: "Erfahrung öffnen", from: "Einzug", until: "Auszug", unknown: "Keine Termine erfasst",
  },
};

export function MyPostExperiences({ arrangements, locale, today }: {
  arrangements: MemberArrangement[]; locale: keyof typeof copy; today: number;
}) {
  if (!arrangements.length) return null;
  const labels = copy[locale];

  return (
    <details className="group/experiences mb-6">
      <summary className="btn btn-secondary flex min-h-11 w-full cursor-pointer items-center justify-start gap-2 text-left sm:w-fit [&::-webkit-details-marker]:hidden">
        <Image src="/landing/community-together.png" width={20} height={20} alt="" unoptimized className="shrink-0 [image-rendering:pixelated]" />
        <span className="flex-1">{labels.heading}</span>
        <span aria-hidden="true" className="ml-auto inline-block group-open/experiences:rotate-180">⌄</span>
      </summary>
      <ul className="mt-3 grid gap-2 sm:grid-cols-2">
        {arrangements.map(arrangement => {
          const ended = arrangement.end_day !== null && arrangement.end_day <= today;
          const status = arrangement.cancelled === arrangement.periods ? labels.cancelled
            : arrangement.denied ? labels.denied
            : arrangement.cancelled ? labels.partlyCancelled : ended ? labels.ended : labels.confirmed;
          const photoClassName = "aspect-[4/3] w-full object-cover [&>span]:gap-0 [&>span]:p-1 [&_svg]:size-4";
          return <li key={arrangement.id} className="grid min-w-0 grid-cols-[minmax(0,5rem)_minmax(0,1fr)] items-start gap-3 border border-line bg-paper p-2.5">
            <div className="min-w-0 space-y-2">
              {arrangement.photo_key
                ? <ListingPhotograph src={photoUrl(arrangement.photo_key, 400)} className={photoClassName} locale={locale} />
                : <MissingListingPhotograph className={photoClassName} locale={locale} />}
              {arrangement.other_name && <ProfileSticker name={arrangement.other_name} image={arrangement.other_image}
                preferences={arrangement.other_sticker} />}
            </div>
            <div className="min-w-0 [overflow-wrap:anywhere]">
              <h2 className="font-serif text-lg leading-tight text-petrol">{arrangement.title}</h2>
              <ul className="mt-1 space-y-0.5 text-sm text-ink-soft">
                {arrangement.dates.map(({ id, starts_on: start, ends_on: end }) => <li key={id}>
                  {start !== null && end !== null ? formatRange(start, end, locale)
                    : start !== null ? `${labels.from} ${formatDay(start, locale)}`
                      : end !== null ? `${labels.until} ${formatDay(end, locale)}` : labels.unknown}
                </li>)}
              </ul>
              <p className="mt-1 text-sm text-ink-muted">{status}{arrangement.outside && ` · ${labels.outside}`}</p>
              <Link href={`/experiences/${arrangement.id}`} className="btn btn-secondary mt-2 min-h-11 font-retro">
                {arrangement.dates_free ? labels.putBack : ended ? labels.view : labels.open}
              </Link>
            </div>
          </li>;
        })}
      </ul>
      <Link href="/safe-home-sharing#safe-home-handover" className="v6-link mt-2 inline-flex min-h-11 items-center gap-2 text-sm">
        <Image src="/icons/listing-information/document.png" width={18} height={18} alt="" unoptimized className="shrink-0 [image-rendering:pixelated]" />
        {labels.guide}
      </Link>
    </details>
  );
}
