import Image from "next/image";
import Link from "next/link";
import { formatDay, formatRange } from "@/lib/dates";
import { reviewWindowDays, type MemberArrangement } from "@/lib/home-sharing-experiences";
import { photoUrl } from "@/lib/photos";
import { isCurrentStay, stayLine, stayMoment } from "@/lib/stay-line";
import { coverPosition } from "@/lib/property-details";
import { ListingPhotograph, MissingListingPhotograph } from "./listing-photograph";
import { Notification } from "./v6/notification";

const copy = {
  en: {
    heading: "Your stays",
    cancelled: "Cancelled", denied: "Didn’t take place", putBack: "Put dates back", outside: "Someone outside SimbaCasa", someone: "A SimbaCasa member", someoneElse: "a SimbaCasa member", partlyCancelled: "Some dates cancelled", confirmed: "Confirmed",
    open: "See the stay", moving: "Moving in or out?", handover: "Handover guide", from: "Move-in", until: "Move-out", unknown: "Dates not recorded",
    hosted: (name: string) => `How was sharing your home with ${name}?`, stayed: (name: string) => `How was your stay with ${name}?`,
    before: (day: string) => `You can write your review before ${day}.`, write: "Write a review",
    free: "These dates are free again.", putBackLong: "You can put them back online.",
  },
  de: {
    heading: "Deine Aufenthalte",
    cancelled: "Abgesagt", denied: "Hat nicht stattgefunden", putBack: "Termine wieder anbieten", outside: "Jemand außerhalb von SimbaCasa", someone: "Jemand von SimbaCasa", someoneElse: "jemandem von SimbaCasa", partlyCancelled: "Einige Termine abgesagt", confirmed: "Bestätigt",
    open: "Aufenthalt ansehen", moving: "Ein- oder Auszug?", handover: "Übergabe", from: "Einzug", until: "Auszug", unknown: "Keine Termine erfasst",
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

const isCancelled = (arrangement: MemberArrangement) => arrangement.cancelled === arrangement.periods;

/** The stays for My Posts and the ones for the member's own profile. Together they are always all of them. */
export function splitStays(arrangements: MemberArrangement[], today: number) {
  const { current = [], finished = [] } = Object.groupBy(arrangements, arrangement => isCurrentStay({
    dates: arrangement.dates, cancelled: isCancelled(arrangement), denied: arrangement.denied,
    reviewDue: arrangement.review_due, datesFree: arrangement.dates_free,
  }, today) ? "current" : "finished");
  // A cancelled stay is only worth a look when someone goes back to it.
  return { current, finished: finished.toSorted((a, b) => Number(isCancelled(a)) - Number(isCancelled(b))) };
}

const listClass = "-mx-2 grid gap-x-6 gap-y-2 sm:grid-cols-2";

/** On My Posts: only stays that are ahead, going on or waiting for this member. Centred below both columns on wide screens. */
export function CurrentStays({ stays, locale, today }: { stays: MemberArrangement[]; locale: keyof typeof copy; today: number }) {
  return <section aria-labelledby="my-experiences">
    <h2 id="my-experiences" className="v6-h2 mb-3 text-petrol lg:text-center">{copy[locale].heading}</h2>
    <ul className="-mx-2 grid gap-x-8 gap-y-2 lg:mx-auto lg:w-fit lg:grid-flow-row lg:[&:has(>li+li)]:grid-cols-[repeat(2,auto)]">{stays.map(stay => <StayRow key={stay.id} arrangement={stay} locale={locale} today={today} />)}</ul>
    {/* One guide for every stay. Nothing in it belongs to a single one. */}
    {stays.some(stay => !stay.review_due && !stay.dates_free) && <p className="mt-4 flex flex-wrap items-center gap-x-2 text-sm text-ink-muted lg:justify-center">
      {copy[locale].moving}
      <Link href="/safe-home-sharing#safe-home-handover" className="v6-link inline-flex min-h-11 items-center gap-1.5 !font-retro text-lg">
        <Image src="/icons/listing-information/document.png" alt="" width={24} height={24} unoptimized className="size-6 object-contain [image-rendering:pixelated]" />{copy[locale].handover}
      </Link>
    </p>}
  </section>;
}

/** On someone's own profile: every other stay of theirs, also without a review. Nobody else sees this list. */
export function FinishedStays({ stays, today }: { stays: MemberArrangement[]; today: number }) {
  if (!stays.length) return null;
  const rows = (items: MemberArrangement[]) => <ul className={listClass}>{items.map(stay => <StayRow key={stay.id} arrangement={stay} locale="en" today={today} />)}</ul>;
  const kept = stays.filter(stay => !isCancelled(stay)).slice(0, 2);
  const rest = stays.filter(stay => !kept.includes(stay));
  return <section aria-labelledby="finished-stays" className="mt-5">
    <h3 id="finished-stays" className="v6-h3 text-petrol">Your past stays</h3>
    <p className="mb-2 text-sm text-ink-muted">Only you can see this list.</p>
    {kept.length > 0 && rows(kept)}
    {rest.length > 0 && <details>
      <summary className="v6-link action-text w-fit cursor-pointer py-3 text-sm">{kept.length ? "More stays" : "Cancelled stays"} ({rest.length})</summary>
      {rows(rest)}
    </details>}
  </section>;
}

function StayRow({ arrangement, locale, today }: { arrangement: MemberArrangement; locale: keyof typeof copy; today: number }) {
  const labels = copy[locale];
  const cancelled = isCancelled(arrangement);
  const moment = cancelled || arrangement.denied ? null : stayMoment(arrangement.dates, today);
  const status = cancelled ? labels.cancelled : arrangement.denied ? labels.denied
    : arrangement.cancelled ? labels.partlyCancelled : moment === "ahead" ? labels.confirmed : null;
  const name = arrangement.other_name ?? (arrangement.outside ? labels.outside : arrangement.as_host ? labels.someone : labels.someoneElse);
  const photoClassName = "aspect-[4/3] w-full object-cover [&>span]:gap-0 [&>span]:p-1 [&_svg]:size-4";
  const columns = cancelled ? "grid-cols-[4rem_minmax(0,1fr)]" : "grid-cols-[var(--post-photo,clamp(6rem,30vw,8rem))_minmax(0,1fr)]";
  return <li>
    <Link href={`/experiences/${arrangement.id}`} data-artwork-link
      className={`grid min-w-0 items-start gap-x-3 p-2 hover:bg-paper focus-visible:bg-paper sm:gap-x-4 ${columns}`}>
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
}
