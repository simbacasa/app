import Image from "next/image";
import Link from "next/link";
import { MyPostsAnimation } from "@/app/my-posts/my-posts-animation";
import { formatDay, formatRange } from "@/lib/dates";
import { reviewWindowDays, type MemberArrangement } from "@/lib/home-sharing-experiences";
import { photoUrl } from "@/lib/photos";
import { stayLine, stayMoment } from "@/lib/stay-line";
import { coverPosition } from "@/lib/property-details";
import { ListingPhotograph, MissingListingPhotograph } from "./listing-photograph";
import { RecordOwnStay } from "./record-own-stay";
import { Notification } from "./v6/notification";

const copy = {
  en: {
    heading: "Your stays", moving: "Moving in or out?", guide: "Move-in, move-out and handover",
    cancelled: "Cancelled", denied: "Didn’t take place", putBack: "Put dates back", outside: "Someone outside SimbaCasa", someone: "A SimbaCasa member", someoneElse: "a SimbaCasa member", cancelledStays: "Cancelled stays", partlyCancelled: "Some dates cancelled", confirmed: "Confirmed",
    open: "See the stay", from: "Move-in", until: "Move-out", unknown: "Dates not recorded", all: "See all stays",
    hosted: (name: string) => `How was sharing your home with ${name}?`, stayed: (name: string) => `How was your stay with ${name}?`,
    before: (day: string) => `You can write your review before ${day}.`, write: "Write a review",
    free: "These dates are free again.", putBackLong: "You can put them back online.",
  },
  de: {
    heading: "Deine Aufenthalte", moving: "Einzug oder Auszug?", guide: "Einzug, Auszug und Übergabe",
    cancelled: "Abgesagt", denied: "Hat nicht stattgefunden", putBack: "Termine wieder anbieten", outside: "Jemand außerhalb von SimbaCasa", someone: "Jemand von SimbaCasa", someoneElse: "jemandem von SimbaCasa", cancelledStays: "Abgesagte Aufenthalte", partlyCancelled: "Einige Termine abgesagt", confirmed: "Bestätigt",
    open: "Aufenthalt ansehen", from: "Einzug", until: "Auszug", unknown: "Keine Termine erfasst", all: "Alle Aufenthalte ansehen",
    hosted: (name: string) => `Wie war es, dein Zuhause mit ${name} zu teilen?`, stayed: (name: string) => `Wie war dein Aufenthalt bei ${name}?`,
    before: (day: string) => `Du kannst deine Bewertung vor dem ${day} schreiben.`, write: "Bewertung schreiben",
    free: "Diese Termine sind wieder frei.", putBackLong: "Du kannst sie wieder anbieten.",
  },
};

type Props = { arrangements: MemberArrangement[]; locale: keyof typeof copy };

/** At the top of My Posts, only while a stay needs something from this member. */
export function ExperiencesToDo({ arrangements, locale }: Props) {
  const labels = copy[locale];
  const waiting = arrangements.filter(arrangement => arrangement.review_due || arrangement.dates_free);
  if (!waiting.length) return null;
  return <div className="mb-6 space-y-2">
    {waiting.map(({ id, title, end_day: end, other_name: name, as_host: asHost, review_due: review }) =>
      <Notification key={id} tone="action" announce="off"
        title={review && name ? (asHost ? labels.hosted : labels.stayed)(name) : labels.free}
        action={<Link href={`/experiences/${id}`} className="btn btn-primary !no-underline">{review ? labels.write : labels.putBack}</Link>}>
        {review && end !== null ? labels.before(formatDay(end + reviewWindowDays, locale)) : `${title}. ${labels.putBackLong}`}
      </Notification>)}
  </div>;
}

/** `canAdd`: this member can tell us about a stay themselves. */
export function MyPostExperiences({ arrangements, locale, today, canAdd }: Props & { today: number; canAdd: boolean }) {
  if (!arrangements.length && !canAdd) return null;
  const labels = copy[locale];
  const isCancelled = (arrangement: MemberArrangement) => arrangement.cancelled === arrangement.periods;
  const row = (arrangement: MemberArrangement) => {
    const cancelled = isCancelled(arrangement);
    const moment = cancelled || arrangement.denied ? null : stayMoment(arrangement.dates, today);
    const status = cancelled ? labels.cancelled : arrangement.denied ? labels.denied
      : arrangement.cancelled ? labels.partlyCancelled : moment === "ahead" ? labels.confirmed : null;
    const name = arrangement.other_name ?? (arrangement.outside ? labels.outside : arrangement.as_host ? labels.someone : labels.someoneElse);
    const photoClassName = "aspect-[4/3] w-full object-cover [&>span]:gap-0 [&>span]:p-1 [&_svg]:size-4";
    return <li key={arrangement.id}>
      <Link href={`/experiences/${arrangement.id}`} data-artwork-link
        className={`grid min-w-0 items-start gap-3 p-2 hover:bg-paper focus-visible:bg-paper ${cancelled ? "grid-cols-[4rem_minmax(0,1fr)]" : "grid-cols-[clamp(6rem,30vw,8rem)_minmax(0,1fr)]"}`}>
        <span data-sticker-art className="block min-w-0">
          {arrangement.photo_key
            ? <ListingPhotograph src={photoUrl(arrangement.photo_key, 400)} position={coverPosition(arrangement.photo_framing)} className={photoClassName} locale={locale} />
            : <MissingListingPhotograph className={photoClassName} locale={locale} />}
        </span>
        <span className="block min-w-0 [overflow-wrap:anywhere]">
          <span data-interaction-label className={`display block leading-tight text-petrol ${cancelled ? "text-base" : "text-lg"}`}>
            {stayLine({ name, asHost: arrangement.as_host, moment, locale })}
          </span>
          <span className="mt-1 block text-sm text-ink-soft">{arrangement.title}</span>
          {arrangement.dates.map(({ id, starts_on: start, ends_on: end }) => <span key={id} className="block text-sm text-ink-muted">
            {start !== null && end !== null ? formatRange(start, end, locale)
              : start !== null ? `${labels.from} ${formatDay(start, locale)}`
                : end !== null ? `${labels.until} ${formatDay(end, locale)}` : labels.unknown}
          </span>)}
          {status && <span className="block text-sm text-ink-muted">{status}</span>}
          <span className="mt-1 block text-sm font-medium text-petrol">
            {arrangement.dates_free ? labels.putBack : arrangement.review_due ? labels.write : labels.open} ›
          </span>
        </span>
      </Link>
    </li>;
  };
  // A cancelled stay is only worth a look when someone goes back to it.
  const stays = arrangements.filter(arrangement => !isCancelled(arrangement));
  const cancelled = arrangements.filter(isCancelled);
  const list = "-mx-2 grid gap-x-6 gap-y-2 sm:grid-cols-2";
  const more = (label: string, items: MemberArrangement[]) => items.length > 0 && <details>
    <summary className="v6-link w-fit cursor-pointer py-3 text-sm">{label}</summary>
    <ul className={list}>{items.map(row)}</ul>
  </details>;

  return (
    <section aria-labelledby="my-experiences" className="mt-10">
      <h2 id="my-experiences" className="v6-h2 mb-3 text-petrol">{labels.heading}</h2>
      <MyPostsAnimation kind="experience" compact />
      {stays.length > 0 && <ul className={`mt-3 ${list}`}>{stays.slice(0, 4).map(row)}</ul>}
      {more(labels.all, stays.slice(4))}
      {more(`${labels.cancelledStays} (${cancelled.length})`, cancelled)}
      <div className={`divide-y divide-line-strong ${arrangements.length ? "mt-3 border-t border-line-strong" : ""}`}>
        {canAdd && <RecordOwnStay />}
        {stays.length > 0 && <div className="flex items-center gap-3 py-4">
          <Image src="/icons/listing-information/document.png" width={48} height={48} alt="" unoptimized className="shrink-0 [image-rendering:pixelated]" />
          <div className="min-w-0">
            <h3 className="v6-h3 text-petrol">{labels.moving}</h3>
            <Link href="/safe-home-sharing#safe-home-handover" className="v6-link inline-flex min-h-11 items-center text-sm">{labels.guide}</Link>
          </div>
        </div>}
      </div>
    </section>
  );
}
