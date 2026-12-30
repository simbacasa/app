import Link from "next/link";
import { formatDay, formatRange } from "@/lib/dates";
import { reviewWindowDays, type MemberArrangement } from "@/lib/home-sharing-experiences";
import { photoUrl } from "@/lib/photos";
import { stayLine, stayMoment } from "@/lib/stay-line";
import { coverPosition } from "@/lib/property-details";
import { ListingPhotograph, MissingListingPhotograph } from "./listing-photograph";
import { Notification } from "./v6/notification";

const copy = {
  en: {
    heading: "Your stays",
    cancelled: "Cancelled", denied: "Didn’t take place", putBack: "Put dates back", outside: "Someone outside SimbaCasa", someone: "A SimbaCasa member", someoneElse: "a SimbaCasa member", partlyCancelled: "Some dates cancelled", confirmed: "Confirmed",
    open: "See the stay", from: "Move-in", until: "Move-out", unknown: "Dates not recorded", more: "More stays",
    hosted: (name: string) => `How was sharing your home with ${name}?`, stayed: (name: string) => `How was your stay with ${name}?`,
    before: (day: string) => `You can write your review before ${day}.`, write: "Write a review",
    free: "These dates are free again.", putBackLong: "You can put them back online.",
  },
  de: {
    heading: "Deine Aufenthalte",
    cancelled: "Abgesagt", denied: "Hat nicht stattgefunden", putBack: "Termine wieder anbieten", outside: "Jemand außerhalb von SimbaCasa", someone: "Jemand von SimbaCasa", someoneElse: "jemandem von SimbaCasa", partlyCancelled: "Einige Termine abgesagt", confirmed: "Bestätigt",
    open: "Aufenthalt ansehen", from: "Einzug", until: "Auszug", unknown: "Keine Termine erfasst", more: "Weitere Aufenthalte",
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

/** Shows the stays that are ahead, going on or waiting for something, or else the latest one. The rest unfolds. */
export function MyPostExperiences({ arrangements, locale, today }: Props & { today: number }) {
  if (!arrangements.length) return null;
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
  const current = arrangements.filter(arrangement => !isCancelled(arrangement) &&
    (arrangement.review_due || arrangement.dates_free || !arrangement.denied && stayMoment(arrangement.dates, today) !== "past"));
  const shown = current.length ? current : arrangements.filter(arrangement => !isCancelled(arrangement)).slice(0, 1);
  // A cancelled stay is only worth a look when someone goes back to it.
  const rest = arrangements.filter(arrangement => !shown.includes(arrangement))
    .toSorted((a, b) => Number(isCancelled(a)) - Number(isCancelled(b)));
  const list = "-mx-2 grid gap-x-6 gap-y-2 sm:grid-cols-2";

  return (
    <section aria-labelledby="my-experiences" className="mt-10">
      <h2 id="my-experiences" className="v6-h2 mb-3 text-petrol">{labels.heading}</h2>
      {shown.length > 0 && <ul className={list}>{shown.map(row)}</ul>}
      {rest.length > 0 && <details>
        <summary className="v6-link w-fit cursor-pointer py-3 text-sm">{labels.more} ({rest.length})</summary>
        <ul className={list}>{rest.map(row)}</ul>
      </details>}
    </section>
  );
}
