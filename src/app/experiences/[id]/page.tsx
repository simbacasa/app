import { and, asc, eq, notInArray, sql } from "drizzle-orm";
import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { ExperienceWindow } from "@/components/experience-window";
import { getDb } from "@/db";
import { listingPhotos, listings, users } from "@/db/schema";
import { photoUrl } from "@/lib/photos";
import { coverPosition, type CoverFraming } from "@/lib/property-details";
import { liveOfferFilter } from "@/lib/post-discovery";
import { isCurrentStay, stayLine, stayMoment } from "@/lib/stay-line";
import { currentUser, isMember } from "@/lib/session";
import { canSeeNames, requireMarketplaceAdmission } from "@/lib/access";
import { experienceForParticipant, publishedPair } from "@/lib/home-sharing-experiences";
import { stayHouseGuide } from "@/lib/house-guide";
import { openWriterQuestion } from "@/lib/review-reports";
import { formatDay, formatRange, fromDayNumber, todayInBerlin } from "@/lib/dates";

export const metadata = { title: "Your stay · SimbaCasa" };

/** The home as this member may still see it: the picture like on My Posts, the post only while it's online. */
async function stayHome(listingId: number | null, asHost: boolean, visible: boolean) {
  if (!listingId || !visible) return { photo: null, photoPosition: undefined, href: null };
  const db = getDb();
  const [[home], live] = await Promise.all([
    db.select({ photo: listingPhotos.r2Key, framing: sql<CoverFraming | null>`${listings.propertyDetails}->'coverFraming'` }).from(listings).leftJoin(listingPhotos, eq(listingPhotos.listingId, listings.id))
      .where(and(eq(listings.id, listingId), notInArray(listings.status, ["hidden", "draft"])))
      .orderBy(asc(listingPhotos.sortOrder), asc(listingPhotos.id)).limit(1),
    asHost ? [] : db.select({ id: listings.id }).from(listings).innerJoin(users, eq(listings.hostId, users.id))
      .where(and(eq(listings.id, listingId), liveOfferFilter())).limit(1),
  ]);
  return { photo: home?.photo ? photoUrl(home.photo, 800) : null, photoPosition: coverPosition(home?.framing), href: home && (asHost || live.length) ? `/listing/${listingId}` : null };
}

export default async function ExperiencePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ wrong?: string }> }) {
  const [route, { wrong }] = await Promise.all([params, searchParams]);
  const id = z.uuid().safeParse(route.id);
  if (!id.success) notFound();
  const path = `/experiences/${id.data}${wrong === "1" ? "?wrong=1" : ""}`;
  const viewer = await currentUser();
  if (!viewer) redirect(`/sign-in?${new URLSearchParams({ next: path })}`);
  requireMarketplaceAdmission(viewer, path);
  if (!isMember(viewer) || viewer.isBanned) notFound();
  const experience = await experienceForParticipant(id.data, viewer.id);
  if (!experience) notFound();
  const { other, available, asHost, own, window, city, periods, denied, free } = experience;
  const applicable = periods.filter(period => !period.cancelled_at);
  const listingId = (applicable.find(period => period.listing_id) ?? periods.find(period => period.listing_id))?.listing_id ?? null;
  const [reviews, question, home, guide] = await Promise.all([publishedPair(id.data, viewer.id, other.id), own ? openWriterQuestion(id.data, viewer.id) : null,
    stayHome(listingId, asHost, canSeeNames(viewer) && (asHost || available)), stayHouseGuide(id.data, experience)]);
  const today = todayInBerlin();
  const dates = periods.map(period => ({
    id: period.id,
    label: period.starts_on !== null && period.ends_on !== null ? formatRange(period.starts_on, period.ends_on)
      : period.starts_on !== null ? `From ${formatDay(period.starts_on)}` : "Dates not recorded",
    cancelled: Boolean(period.cancelled_at),
    canCancel: !period.cancelled_at && !period.denied && period.starts_on !== null && period.starts_on >= today,
    change: !period.cancelled_at && !period.denied && period.starts_on !== null && (period.ends_on === null || period.ends_on > today) ? {
      startsOn: fromDayNumber(period.starts_on), endsOn: period.ends_on === null ? "" : fromDayNumber(period.ends_on),
      earliestEnd: fromDayNumber(Math.max(today, period.starts_on + 1)),
    } : null,
  }));
  const started = applicable.some(period => period.starts_on === null || period.starts_on <= today);
  const reviewOpen = Boolean(window?.open && !own?.published_at && available);
  const finished = !isCurrentStay({ dates: applicable, cancelled: !applicable.length, denied: denied.mine || denied.other,
    reviewDue: reviewOpen && !own && !denied.mine, datesFree: free.length > 0 }, today);
  return <ExperienceWindow finished={finished} id={id.data} viewerId={viewer.id} profileHref={available && other.id ? `/members/${encodeURIComponent(other.id)}` : null} name={other.name} image={other.image} profileSticker={other.profileSticker}
    home={{ title: periods[0].listing_title, city, ...home }}
    guide={guide && { listingId: guide.listingId, written: guide.written, open: guide.open, current: guide.current, readable: guide.readable, note: asHost ? guide.guestNote : null }}
    line={stayLine({ name: !asHost && !available ? "a SimbaCasa member" : other.name, asHost,
      moment: denied.mine || denied.other ? null : stayMoment(applicable, today) })}
    dates={dates} asHost={asHost} reviewOpen={reviewOpen}
    denied={denied} canDeny={applicable.length > 0 && !own && !periods.some(period => period.hq_confirmed_at) && (!asHost || started) && !(window && today >= window.deadline)}
    available={available} askWhatsWrong={wrong === "1"} free={free.flatMap(period => period.nights.map(night => formatRange(night.startDay, night.endDay)))}
    rented={asHost && periods.some(period => period.open_ended)}
    reviewDeadline={window ? formatDay(window.deadline) : null}
    reviewOpensOn={window && today < window.end ? formatDay(window.end) : null}
    initial={own ? { answers: own.answers, recommendation: own.recommendation, body: own.body } : undefined}
    published={Boolean(own && !denied.other && (own.published_at || (window && todayInBerlin() >= window.deadline)))}
    reviews={reviews} ownHidden={Boolean(own?.hidden_at)} question={question}
    reportHref={!other.id ? null : `/stays/${periods.find(period => !period.cancelled_at)?.id ?? periods[0].id}/feedback?concern=1`} />;
}
