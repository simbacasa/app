import type { StickerPreferences } from "./profile-sticker";
import { getSql } from "@/db";
import { z } from "zod";
import { mergeBlocks, removeBookedNights } from "./blocks";
import { todayInBerlin } from "./dates";
import type { CoverFraming } from "./property-details";

export const reviewWindowDays = 14;
const reviewFields = z.object({
  answers: z.array(z.enum(["yes", "partly", "no"]).nullable()).length(4),
  recommendation: z.enum(["absolutely", "maybe", "no"]),
  body: z.string().trim().max(1000),
});
/** "Maybe" and "No" are public, so they come with a few words. */
const saysWhy = (review: { recommendation: string; body: string }) => review.recommendation === "absolutely" || review.body.length > 0;
export const experienceReview = reviewFields.refine(saysWhy);
export const confirmedExperienceReview = reviewFields.extend({ stayHappened: z.literal(true) }).refine(saysWhy);
export type ExperienceReview = z.infer<typeof experienceReview>;
type Period = { id: number; starts_on: number | null; ends_on: number | null; cancelled_at: Date | null };
type ArrangementPeriod = Period & {
  denied: boolean; host_denied_at: Date | null; guest_denied_at: Date | null; hq_confirmed_at: Date | null;
  nights: { startDay: number; endDay: number }[]; can_put_back: boolean; open_ended: boolean;
  host_available: boolean; guest_available: boolean; listing_id: number | null;
  host_id: string; guest_id: string | null; guest_outside: boolean; host_name: string | null; guest_name: string | null;
  host_image: string | null; guest_image: string | null;
  host_sticker: StickerPreferences | null; guest_sticker: StickerPreferences | null; city: string | null; listing_title: string;
};

export function experienceWindow(periods: Period[], today: number) {
  const applicable = periods.filter(period => !period.cancelled_at);
  if (!applicable.length || applicable.some(period => period.ends_on === null)) return null;
  const end = Math.max(...applicable.map(period => period.ends_on!));
  const deadline = end + reviewWindowDays;
  return { end, deadline, open: today >= end && today < deadline };
}

type Sql = ReturnType<typeof getSql> | import("postgres").TransactionSql;

/** The nights of a stay that nobody uses any more: all of a cancelled one, or what's left of a shortened one. */
export function freeNights(stay: Pick<Period, "starts_on" | "ends_on" | "cancelled_at"> & { denied: boolean },
  nights: { startDay: number; endDay: number }[], today: number) {
  const ahead = mergeBlocks(nights.map(night => ({ startDay: Math.max(night.startDay, today), endDay: night.endDay })));
  if (stay.cancelled_at || stay.denied) return ahead;
  return stay.starts_on === null || stay.ends_on === null ? []
    : removeBookedNights(ahead, { startDay: stay.starts_on, endDay: stay.ends_on });
}

export async function experienceForParticipant(arrangement: string, member: string, db: Sql = getSql()) {
  const periods = await db<ArrangementPeriod[]>`
    SELECT s.id,s.starts_on,s.ends_on,s.cancelled_at,s.denied,s.host_denied_at,s.guest_denied_at,s.hq_confirmed_at,s.host_id,s.guest_id,s.guest_outside,s.listing_id,s.listing_title,
      h.name AS host_name,g.name AS guest_name,h.image AS host_image,g.image AS guest_image,
      h.profile_sticker AS host_sticker,g.profile_sticker AS guest_sticker,l.city,
      h.member_status='member' AND NOT h.is_banned AS host_available,
      coalesce(g.member_status='member' AND NOT g.is_banned,false) AS guest_available,
      coalesce(l.status IN ('published','paused','taken','archived') AND l.open_ended_start_day IS NULL,false) AS can_put_back,
      coalesce(l.open_ended_start_day IS NOT NULL AND l.status='taken',false) AS open_ended,
      coalesce((SELECT jsonb_agg(jsonb_build_object('startDay',n.start_day,'endDay',n.end_day))
        FROM stay_offer_nights n WHERE n.stay_id=s.id),'[]'::jsonb) AS nights
    FROM stays s JOIN users h ON h.id=s.host_id LEFT JOIN users g ON g.id=s.guest_id
    LEFT JOIN listings l ON l.id=s.listing_id
    WHERE s.arrangement_id=${arrangement} AND (s.host_id=${member} OR s.guest_id=${member})
      AND EXISTS (SELECT 1 FROM users me WHERE me.id=${member} AND me.member_status='member' AND NOT me.is_banned)
    ORDER BY s.starts_on,s.id
  `;
  if (!periods.length) return null;
  const [first] = periods;
  const asHost = first.host_id === member;
  const today = todayInBerlin();
  const [own] = await db<{ answers: ExperienceReview["answers"]; recommendation: ExperienceReview["recommendation"]; body: string; published_at: Date | null; hidden_at: Date | null }[]>`
    SELECT answers,recommendation,body,published_at,hidden_at FROM reviews
    WHERE arrangement_id=${arrangement} AND author_id=${member}
  `;
  // A suspended or deleted member keeps no name or picture here. The dates and the way to the team stay.
  const available = asHost ? first.guest_available : first.host_available;
  const name = asHost ? first.guest_name : first.host_name;
  const applicable = periods.filter(period => !period.cancelled_at);
  return {
    periods, asHost, own, available,
    window: experienceWindow(periods, today),
    /** Who says the stay didn't take place, while HQ hasn't said that it counts. */
    denied: {
      mine: applicable.some(period => period.denied && (asHost ? period.host_denied_at : period.guest_denied_at)),
      other: applicable.some(period => period.denied && (asHost ? period.guest_denied_at : period.host_denied_at)),
    },
    /** Dates the host can put back online. */
    free: !asHost ? [] : periods.filter(period => period.can_put_back)
      .map(period => ({ id: period.id, nights: freeNights(period, period.nights, today) })).filter(({ nights }) => nights.length),
    other: {
      id: asHost ? first.guest_id : first.host_id,
      name: available ? name?.trim().split(/\s+/)[0] || "your fellow member"
        : asHost && first.guest_outside ? "Someone outside SimbaCasa" : "A SimbaCasa member",
      image: !available ? null : asHost ? first.guest_image : first.host_image,
      profileSticker: !available ? null : asHost ? first.guest_sticker : first.host_sticker,
    },
    city: first.city,
  };
}

const lockArrangement = (tx: Sql, arrangement: string) => tx`SELECT pg_advisory_xact_lock(hashtextextended(${arrangement}, 0))`;

export async function submitExperience(arrangement: string, member: string, input: ExperienceReview) {
  return getSql().begin(async tx => {
    await lockArrangement(tx, arrangement);
    const current = await experienceForParticipant(arrangement, member, tx);
    if (!current) return "missing";
    if (!current.window?.open || current.own?.published_at || !current.available) return "closed";
    // Writing a review says the stay took place, whatever this person answered before.
    await tx`UPDATE stays SET host_denied_at=CASE WHEN host_id=${member} THEN NULL ELSE host_denied_at END,
      guest_denied_at=CASE WHEN guest_id=${member} THEN NULL ELSE guest_denied_at END WHERE arrangement_id=${arrangement}`;
    await tx`
      INSERT INTO reviews (stay_id,arrangement_id,author_id,subject_id,body,answers,recommendation)
      VALUES (${current.periods[0].id},${arrangement},${member},${current.other.id},${input.body},${JSON.stringify(input.answers)}::text::jsonb,${input.recommendation})
      ON CONFLICT (arrangement_id, author_id) DO UPDATE SET
        body=excluded.body,answers=excluded.answers,recommendation=excluded.recommendation,
        hq_seen_at=CASE WHEN reviews.recommendation='no' THEN reviews.hq_seen_at END
    `;
    const [other] = await tx`SELECT id FROM reviews WHERE arrangement_id=${arrangement} AND author_id=${current.other.id}`;
    if (!other) return "waiting";
    await tx`UPDATE reviews SET published_at=now() WHERE arrangement_id=${arrangement} AND published_at IS NULL`;
    return "published";
  });
}

/** "closed": it already started. "unchanged": it was cancelled before, so nobody needs to hear about it again. */
export async function cancelExperiencePeriod(arrangement: string, stay: number, member: string): Promise<"cancelled" | "unchanged" | "closed"> {
  return getSql().begin(async tx => {
    await lockArrangement(tx, arrangement);
    const [cancelled] = await tx`
      UPDATE stays SET cancelled_at=now(),cancelled_by=CASE WHEN host_id=${member} THEN 'host' ELSE 'guest' END
      WHERE arrangement_id=${arrangement} AND id=${stay} AND (host_id=${member} OR guest_id=${member})
        AND cancelled_at IS NULL AND starts_on>=${todayInBerlin()}
      RETURNING id
    `;
    if (cancelled) return "cancelled";
    const [before] = await tx`SELECT id FROM stays WHERE arrangement_id=${arrangement} AND id=${stay}
      AND (host_id=${member} OR guest_id=${member}) AND cancelled_at IS NOT NULL`;
    return before ? "unchanged" : "closed";
  });
}

/**
 * One of the two says this stay didn't take place, or isn't theirs. What hasn't started is cancelled. The rest
 * stops counting: no review is shown and no stay is added to a profile, unless HQ finds that it did take place.
 */
export async function denyExperience(arrangement: string, member: string) {
  return getSql().begin(async tx => {
    await lockArrangement(tx, arrangement);
    const current = await experienceForParticipant(arrangement, member, tx);
    if (!current) return { status: "missing" as const };
    const today = todayInBerlin();
    if (current.own || current.periods.some(period => period.hq_confirmed_at) || (current.window && today >= current.window.deadline)) return { status: "closed" as const };
    const role = current.asHost ? "host" : "guest";
    const cancelled = await tx<{ id: number }[]>`UPDATE stays SET cancelled_at=now(),cancelled_by=${role}
      WHERE arrangement_id=${arrangement} AND cancelled_at IS NULL AND starts_on>${today} RETURNING id`;
    const denied = await tx<{ id: number }[]>`UPDATE stays SET ${tx(current.asHost ? "host_denied_at" : "guest_denied_at")}=now()
      WHERE arrangement_id=${arrangement} AND cancelled_at IS NULL AND ${tx(current.asHost ? "host_denied_at" : "guest_denied_at")} IS NULL
      RETURNING id`;
    return { status: "saved" as const, stay: denied[0]?.id ?? null, cancelled: cancelled.map(row => row.id), agreed: current.denied.other };
  });
}

/** "It did take place" after all. */
export async function undoExperienceDenial(arrangement: string, member: string) {
  return getSql().begin(async tx => {
    await lockArrangement(tx, arrangement);
    const current = await experienceForParticipant(arrangement, member, tx);
    if (!current) return "missing" as const;
    if (current.window && todayInBerlin() >= current.window.deadline) return "closed" as const;
    await tx`UPDATE stays SET ${tx(current.asHost ? "host_denied_at" : "guest_denied_at")}=NULL WHERE arrangement_id=${arrangement}`;
    return "saved" as const;
  });
}

/**
 * The stay is shorter than recorded, or its move-out day is known now. Either of them can say so until it's over.
 * A longer stay is recorded by the host from the open dates, as always.
 */
export async function changeExperienceDates(arrangement: string, stay: number, member: string, startsOn: number, endsOn: number):
Promise<"changed" | "unchanged" | "closed" | "invalid"> {
  return getSql().begin(async tx => {
    await lockArrangement(tx, arrangement);
    const today = todayInBerlin();
    const [current] = await tx<Period[]>`SELECT id,starts_on,ends_on,cancelled_at FROM stays
      WHERE arrangement_id=${arrangement} AND id=${stay} AND (host_id=${member} OR guest_id=${member})
        AND cancelled_at IS NULL AND NOT denied AND starts_on IS NOT NULL AND (ends_on IS NULL OR ends_on>${today}) FOR UPDATE`;
    if (!current) return "closed";
    if (startsOn === current.starts_on && endsOn === current.ends_on) return "unchanged";
    if (startsOn >= endsOn || endsOn < today || startsOn < current.starts_on!
      || (current.ends_on !== null && endsOn > current.ends_on)) return "invalid";
    await tx`UPDATE stays SET starts_on=${startsOn},ends_on=${endsOn} WHERE id=${stay}`;
    return "changed";
  });
}

/** A former member's review `r`, unless the person it's about says that the stay never took place. */
const keptAndShown = (db: Sql) => db`(r.kept_end_day IS NOT NULL AND NOT EXISTS (
  SELECT 1 FROM stays gone WHERE gone.arrangement_id=r.arrangement_id AND gone.cancelled_at IS NULL AND gone.denied))`;

export type PublishedExperience = Awaited<ReturnType<typeof publishedExperiences>>[number];

export async function publishedExperiences(member: string, listingId?: number, arrangement?: string) {
  const today = todayInBerlin();
  const db = getSql();
  return db<{
    id: number; arrangement_id: string; body: string; recommendation: ExperienceReview["recommendation"]; reply: string | null;
    /** Null: a former member. */
    author_id: string | null; author_name: string | null; author_image: string | null; author_sticker: StickerPreferences | null; by_host: boolean; end_day: number;
  }[]>`
    WITH ended AS (
      SELECT arrangement_id,max(ends_on)::integer AS end_day,max(host_id) AS host_id
      FROM stays WHERE arrangement_id IS NOT NULL AND cancelled_at IS NULL AND NOT denied
        ${arrangement === undefined ? db`` : db`AND arrangement_id=${arrangement}`}
      GROUP BY arrangement_id HAVING count(ends_on)=count(*) AND max(ends_on)<=${today}
        ${listingId === undefined ? db`` : db`AND bool_and(listing_id IS NOT DISTINCT FROM ${listingId}::integer)
          AND bool_and(host_id=${member})`}
    )
    SELECT r.id,r.arrangement_id,r.body,r.recommendation,r.reply,r.author_id,split_part(trim(u.name),' ',1) AS author_name,u.image AS author_image,u.profile_sticker AS author_sticker,
      coalesce(r.kept_by_host,r.author_id=e.host_id) AS by_host,coalesce(r.kept_end_day,e.end_day) AS end_day
    FROM reviews r LEFT JOIN ended e ON e.arrangement_id=r.arrangement_id LEFT JOIN users u ON u.id=r.author_id
    WHERE r.subject_id=${member} AND r.hidden_at IS NULL ${arrangement === undefined ? db`` : db`AND r.arrangement_id=${arrangement}`}
      AND CASE WHEN r.author_id IS NULL THEN ${keptAndShown(db)}
          ${listingId === undefined ? db`` : db`AND r.kept_listing_id=${listingId} AND NOT r.kept_by_host`}
        ELSE e.arrangement_id IS NOT NULL AND u.member_status='member' AND NOT u.is_banned
          ${listingId === undefined ? db`` : db`AND r.author_id<>e.host_id
            AND EXISTS (SELECT 1 FROM stays s WHERE s.arrangement_id=r.arrangement_id
              AND s.guest_id=r.author_id AND s.cancelled_at IS NULL)`} END
      AND (r.published_at IS NOT NULL OR coalesce(r.kept_end_day,e.end_day)+${reviewWindowDays}<=${today})
    ORDER BY coalesce(r.kept_end_day,e.end_day) DESC,r.id DESC
  `;
}

/** What the two wrote about each other in one stay, once it's published. The same rules as on their profiles. */
export async function publishedPair(arrangement: string, member: string, other: string | null) {
  const [[own], [theirs]] = await Promise.all([
    other ? publishedExperiences(other, undefined, arrangement) : [], publishedExperiences(member, undefined, arrangement),
  ]);
  const text = (review?: PublishedExperience) => review ? { id: review.id, body: review.body, recommendation: review.recommendation, reply: review.reply } : null;
  return { own: text(own), theirs: text(theirs) };
}

/** The one public reply to a review about this member. It can be reworded, and an empty one takes it back. */
export async function replyToReview(id: number, member: string, reply: string) {
  if (!(await publishedExperiences(member)).some(review => review.id === id)) return false;
  await getSql()`UPDATE reviews SET reply=${reply || null},replied_at=${reply ? new Date().toISOString() : null}
    WHERE id=${id} AND subject_id=${member}`;
  return true;
}

export async function completedExperienceCount(member: string) {
  const [result] = await getSql()`
    SELECT count(*)::integer AS total FROM (
      SELECT arrangement_id FROM stays
      WHERE arrangement_id IS NOT NULL AND guest_id IS NOT NULL AND cancelled_at IS NULL AND NOT denied
        AND (host_id=${member} OR guest_id=${member})
      GROUP BY arrangement_id HAVING count(ends_on)=count(*) AND max(ends_on)<=${todayInBerlin()}
      UNION SELECT r.arrangement_id FROM reviews r WHERE r.subject_id=${member} AND r.author_id IS NULL AND ${keptAndShown(getSql())}
        AND r.kept_end_day<=${todayInBerlin()}
    ) AS completed
  `;
  return Number(result.total);
}

/** "No" answers nobody in HQ has looked at yet. */
export async function unseenNoCount() {
  const [row] = await getSql()<{ total: number }[]>`SELECT count(*)::integer AS total FROM reviews
    WHERE arrangement_id IS NOT NULL AND recommendation='no' AND hq_seen_at IS NULL`;
  return row.total;
}

/** A stay `s` one person reviewed and the other says never happened, until HQ decides whether it counts. */
export const openDisagreement = (db: ReturnType<typeof getSql>) => db`(s.denied AND s.cancelled_at IS NULL
  AND EXISTS (SELECT 1 FROM reviews r WHERE r.arrangement_id=s.arrangement_id)
  AND NOT EXISTS (SELECT 1 FROM hq_audit a WHERE a.action='stay-not-counted' AND a.target=s.arrangement_id::text))`;

export async function disputedStayCount() {
  const db = getSql();
  const [row] = await db<{ total: number }[]>`SELECT count(DISTINCT s.arrangement_id)::integer AS total FROM stays s WHERE ${openDisagreement(db)}`;
  return row.total;
}

export type MemberArrangement = {
  id: string;
  listing_id: number | null;
  title: string;
  end_day: number | null;
  periods: number;
  cancelled: number;
  /** One of the two says it didn't take place. */
  denied: boolean;
  /** This member shares the home, and dates of it are free again. */
  dates_free: boolean;
  /** The stay is over, reviews are open and this member hasn't written theirs. */
  review_due: boolean;
  as_host: boolean;
  outside: boolean;
  dates: Pick<Period, "id" | "starts_on" | "ends_on">[];
  photo_key: string | null;
  photo_framing: CoverFraming | null;
  other_name: string | null;
  other_image: string | null;
  other_sticker: StickerPreferences | null;
};

export async function listMemberArrangements(member: string, showMemberDetails: boolean) {
  const today = todayInBerlin();
  return getSql()<MemberArrangement[]>`
    WITH participant_periods AS (
      SELECT s.*, s.host_id=${member} AND l.status IN ('published','paused','taken','archived') AND l.open_ended_start_day IS NULL AND EXISTS (
          SELECT 1 FROM stay_offer_nights n WHERE n.stay_id=s.id AND n.end_day>${today}
            AND (s.cancelled_at IS NOT NULL OR s.denied OR greatest(n.start_day,${today})<s.starts_on OR n.end_day>s.ends_on)
        ) AS free_again
      FROM stays s LEFT JOIN listings l ON l.id=s.listing_id
      WHERE s.arrangement_id IS NOT NULL AND (s.host_id=${member} OR s.guest_id=${member})
    ), arrangements AS (
      SELECT arrangement_id AS id, max(listing_title) AS title,
        max(ends_on) FILTER (WHERE cancelled_at IS NULL) AS end_day,
        count(*)::integer AS periods, count(cancelled_at)::integer AS cancelled,
        bool_or(denied AND cancelled_at IS NULL) AS denied, coalesce(bool_or(free_again),false) AS dates_free, bool_or(guest_outside) AS outside,
        bool_or(host_id=${member}) AS as_host, bool_or(cancelled_at IS NULL AND ends_on IS NULL) AS end_unknown,
        max(created_at) AS created_at,
        (array_agg(listing_id ORDER BY cancelled_at NULLS FIRST, starts_on NULLS LAST, id)
          FILTER (WHERE listing_id IS NOT NULL))[1] AS listing_id,
        (array_agg(CASE WHEN host_id=${member} THEN guest_id ELSE host_id END ORDER BY id))[1] AS other_id,
        jsonb_agg(jsonb_build_object('id',id,'starts_on',starts_on,'ends_on',ends_on)
          ORDER BY starts_on NULLS LAST, id) FILTER (WHERE cancelled_at IS NULL) AS active_dates,
        jsonb_agg(jsonb_build_object('id',id,'starts_on',starts_on,'ends_on',ends_on)
          ORDER BY starts_on NULLS LAST, id) AS recorded_dates
      FROM participant_periods
      GROUP BY arrangement_id ORDER BY max(created_at) DESC, arrangement_id LIMIT 50
    )
    SELECT a.id, a.listing_id, a.title, a.end_day, a.periods, a.cancelled, a.denied, a.dates_free, a.outside, a.as_host,
      coalesce(other.id IS NOT NULL AND NOT a.denied AND NOT a.end_unknown AND a.end_day<=${today} AND a.end_day>${today - reviewWindowDays}
        AND NOT EXISTS (SELECT 1 FROM reviews r WHERE r.arrangement_id=a.id AND r.author_id=${member}),false) AS review_due,
      coalesce(a.active_dates, a.recorded_dates) AS dates,
      photo.r2_key AS photo_key, listing.property_details->'coverFraming' AS photo_framing, split_part(trim(other.name),' ',1) AS other_name,
      other.image AS other_image, other.profile_sticker AS other_sticker
    FROM arrangements a
    LEFT JOIN users other ON ${showMemberDetails} AND other.id=a.other_id
      AND other.member_status='member' AND NOT other.is_banned
    LEFT JOIN listings listing ON ${showMemberDetails} AND listing.id=a.listing_id
      AND listing.status NOT IN ('hidden','draft')
    LEFT JOIN LATERAL (
      SELECT r2_key FROM listing_photos WHERE listing_id=listing.id ORDER BY sort_order,id LIMIT 1
    ) photo ON true
    ORDER BY a.created_at DESC, a.id
  `;
}

/** Who to ask for a review today: when the stay ends, and once more three days before the window closes. */
export async function experienceNotices(today: number, limit: number) {
  return getSql()<{ id: string; user_id: string; as_host: boolean; end_day: number; kind: "invite" | "reminder" }[]>`
    WITH eligible AS (
      SELECT arrangement_id AS id, max(host_id) AS host_id,max(guest_id) AS guest_id,max(ends_on) AS end_day,
        CASE WHEN max(ends_on)<=${today - 11} THEN 'reminder' ELSE 'invite' END AS kind
      FROM stays WHERE arrangement_id IS NOT NULL AND cancelled_at IS NULL AND NOT denied AND guest_id IS NOT NULL
      GROUP BY arrangement_id
      HAVING count(ends_on)=count(*) AND max(ends_on)<=${today} AND max(ends_on)>${today - reviewWindowDays}
    )
    SELECT e.id,u.id AS user_id,u.id=e.host_id AS as_host,e.end_day,e.kind
    FROM eligible e
    JOIN users u ON u.id IN (e.host_id,e.guest_id)
    JOIN users other ON other.id=CASE WHEN u.id=e.host_id THEN e.guest_id ELSE e.host_id END
    WHERE u.member_status='member' AND NOT u.is_banned AND other.member_status='member' AND NOT other.is_banned
      AND NOT EXISTS (SELECT 1 FROM reviews r WHERE r.arrangement_id=e.id AND r.author_id=u.id)
      AND NOT EXISTS (SELECT 1 FROM bot_notices sent WHERE sent.user_id=u.id AND sent.outcome<>'blocked'
        AND sent.notice_key='experience:'||e.id||':'||e.kind)
    ORDER BY e.end_day LIMIT ${limit}
  `;
}

/** The last week's review news: someone is waiting for the other's review, or reviews became visible. */
export async function recentReviewNews(today: number) {
  return getSql()<{ id: string; out: boolean }[]>`
    WITH ended AS (
      SELECT arrangement_id,max(ends_on)::integer AS end_day FROM stays
      WHERE arrangement_id IS NOT NULL AND cancelled_at IS NULL AND NOT denied
      GROUP BY arrangement_id HAVING count(ends_on)=count(*)
    )
    SELECT r.arrangement_id AS id,bool_or(r.published_at IS NOT NULL OR coalesce(r.kept_end_day,e.end_day)+${reviewWindowDays}<=${today}) AS out
    FROM reviews r LEFT JOIN ended e ON e.arrangement_id=r.arrangement_id
    WHERE coalesce(r.kept_end_day,e.end_day) IS NOT NULL AND (coalesce(r.published_at,r.created_at)>now()-interval '7 days'
      OR (r.published_at IS NULL AND coalesce(r.kept_end_day,e.end_day)+${reviewWindowDays} BETWEEN ${today - 7} AND ${today}))
    GROUP BY r.arrangement_id
  `;
}
