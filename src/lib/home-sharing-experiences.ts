import type { StickerPreferences } from "./profile-sticker";
import { getSql } from "@/db";
import { z } from "zod";
import { todayInBerlin } from "./dates";

export const reviewWindowDays = 14;
export const experienceReview = z.object({
  answers: z.array(z.enum(["yes", "partly", "no"])).length(4),
  recommendation: z.enum(["absolutely", "maybe", "no"]),
  body: z.string().trim().max(1000),
});
export const confirmedExperienceReview = experienceReview.extend({ stayHappened: z.literal(true) });
export type ExperienceReview = z.infer<typeof experienceReview>;
type Period = { id: number; starts_on: number | null; ends_on: number | null; cancelled_at: Date | null };
type ArrangementPeriod = Period & {
  host_id: string; guest_id: string; host_name: string | null; guest_name: string | null;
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

export async function experienceForParticipant(arrangement: string, member: string, db: ReturnType<typeof getSql> | import("postgres").TransactionSql = getSql()) {
  const periods = await db<ArrangementPeriod[]>`
    SELECT s.id,s.starts_on,s.ends_on,s.cancelled_at,s.host_id,s.guest_id,s.listing_title,
      h.name AS host_name,g.name AS guest_name,h.image AS host_image,g.image AS guest_image,
      h.profile_sticker AS host_sticker,g.profile_sticker AS guest_sticker,l.city
    FROM stays s JOIN users h ON h.id=s.host_id JOIN users g ON g.id=s.guest_id
    LEFT JOIN listings l ON l.id=s.listing_id
    WHERE s.arrangement_id=${arrangement} AND (s.host_id=${member} OR s.guest_id=${member})
      AND NOT h.is_banned AND NOT g.is_banned AND h.member_status='member' AND g.member_status='member'
    ORDER BY s.starts_on,s.id
  `;
  if (!periods.length) return null;
  const [first] = periods;
  const asHost = first.host_id === member;
  const [own] = await db<{ answers: ExperienceReview["answers"]; recommendation: ExperienceReview["recommendation"]; body: string; published_at: Date | null }[]>`
    SELECT answers,recommendation,body,published_at FROM reviews
    WHERE arrangement_id=${arrangement} AND author_id=${member}
  `;
  return {
    periods, asHost, own,
    window: experienceWindow(periods, todayInBerlin()),
    other: {
      id: asHost ? first.guest_id : first.host_id,
      name: (asHost ? first.guest_name : first.host_name)?.trim().split(/\s+/)[0] || "your fellow member",
      image: asHost ? first.guest_image : first.host_image,
      profileSticker: asHost ? first.guest_sticker : first.host_sticker,
    },
    city: first.city,
  };
}

export async function submitExperience(arrangement: string, member: string, input: ExperienceReview) {
  return getSql().begin(async tx => {
    await tx`SELECT pg_advisory_xact_lock(hashtextextended(${arrangement}, 0))`;
    const current = await experienceForParticipant(arrangement, member, tx);
    if (!current) return "missing";
    if (!current.window?.open || current.own?.published_at) return "closed";
    await tx`
      INSERT INTO reviews (stay_id,arrangement_id,author_id,subject_id,body,answers,recommendation)
      VALUES (${current.periods[0].id},${arrangement},${member},${current.other.id},${input.body},${JSON.stringify(input.answers)}::text::jsonb,${input.recommendation})
      ON CONFLICT (arrangement_id, author_id) DO UPDATE SET
        body=excluded.body,answers=excluded.answers,recommendation=excluded.recommendation
    `;
    const [other] = await tx`SELECT id FROM reviews WHERE arrangement_id=${arrangement} AND author_id=${current.other.id}`;
    if (!other) return "waiting";
    await tx`UPDATE reviews SET published_at=now() WHERE arrangement_id=${arrangement} AND published_at IS NULL`;
    return "published";
  });
}

export async function cancelExperiencePeriod(arrangement: string, stay: number, member: string) {
  return getSql().begin(async tx => {
    await tx`SELECT pg_advisory_xact_lock(hashtextextended(${arrangement}, 0))`;
    const rows = await tx`
      UPDATE stays SET cancelled_at=coalesce(cancelled_at,now())
      WHERE arrangement_id=${arrangement} AND id=${stay} AND (host_id=${member} OR guest_id=${member})
        AND (cancelled_at IS NOT NULL OR starts_on>${todayInBerlin()})
      RETURNING id
    `;
    return Boolean(rows.length);
  });
}

export async function publishedExperiences(member: string, listingId?: number) {
  const today = todayInBerlin();
  const db = getSql();
  return db<{
    id: number; body: string; recommendation: ExperienceReview["recommendation"];
    author_id: string; author_name: string | null; author_image: string | null; author_sticker: StickerPreferences | null; by_host: boolean; end_day: number;
  }[]>`
    WITH ended AS (
      SELECT arrangement_id,max(ends_on)::integer AS end_day,max(host_id) AS host_id
      FROM stays WHERE arrangement_id IS NOT NULL AND cancelled_at IS NULL
      GROUP BY arrangement_id HAVING count(ends_on)=count(*) AND max(ends_on)<=${today}
        ${listingId === undefined ? db`` : db`AND bool_and(listing_id IS NOT DISTINCT FROM ${listingId}::integer)
          AND bool_and(host_id=${member})`}
    )
    SELECT r.id,r.body,r.recommendation,r.author_id,split_part(trim(u.name),' ',1) AS author_name,u.image AS author_image,u.profile_sticker AS author_sticker,
      r.author_id=e.host_id AS by_host,e.end_day
    FROM reviews r JOIN ended e ON e.arrangement_id=r.arrangement_id JOIN users u ON u.id=r.author_id
    WHERE r.subject_id=${member} AND r.hidden_at IS NULL AND u.member_status='member' AND NOT u.is_banned
      ${listingId === undefined ? db`` : db`AND r.author_id<>e.host_id
        AND EXISTS (SELECT 1 FROM stays s WHERE s.arrangement_id=r.arrangement_id
          AND s.guest_id=r.author_id AND s.cancelled_at IS NULL)`}
      AND (r.published_at IS NOT NULL OR e.end_day+${reviewWindowDays}<=${today})
    ORDER BY e.end_day DESC,r.id DESC
  `;
}

export async function completedExperienceCount(member: string) {
  const [result] = await getSql()`
    SELECT count(*)::integer AS total FROM (
      SELECT arrangement_id FROM stays
      WHERE arrangement_id IS NOT NULL AND guest_id IS NOT NULL AND cancelled_at IS NULL
        AND (host_id=${member} OR guest_id=${member})
      GROUP BY arrangement_id HAVING count(ends_on)=count(*) AND max(ends_on)<=${todayInBerlin()}
    ) AS completed
  `;
  return Number(result.total);
}

export type MemberArrangement = {
  id: string;
  title: string;
  end_day: number | null;
  periods: number;
  cancelled: number;
  dates: Pick<Period, "id" | "starts_on" | "ends_on">[];
  photo_key: string | null;
  other_name: string | null;
  other_image: string | null;
  other_sticker: StickerPreferences | null;
};

export async function listMemberArrangements(member: string, showMemberDetails: boolean) {
  return getSql()<MemberArrangement[]>`
    WITH participant_periods AS (
      SELECT * FROM stays WHERE arrangement_id IS NOT NULL AND guest_id IS NOT NULL
        AND (host_id=${member} OR guest_id=${member})
    ), arrangements AS (
      SELECT arrangement_id AS id, max(listing_title) AS title,
        max(ends_on) FILTER (WHERE cancelled_at IS NULL) AS end_day,
        count(*)::integer AS periods, count(cancelled_at)::integer AS cancelled,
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
    SELECT a.id, a.title, a.end_day, a.periods, a.cancelled,
      coalesce(a.active_dates, a.recorded_dates) AS dates,
      photo.r2_key AS photo_key, split_part(trim(other.name),' ',1) AS other_name,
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

export async function experienceNotices(today: number, limit: number) {
  return getSql()<{ id: string; user_id: string; telegram_id: number; as_host: boolean; end_day: number; kind: "invite" | "reminder" }[]>`
    WITH eligible AS (
      SELECT arrangement_id AS id, max(host_id) AS host_id,max(guest_id) AS guest_id,max(ends_on) AS end_day
      FROM stays WHERE arrangement_id IS NOT NULL AND cancelled_at IS NULL AND guest_id IS NOT NULL
      GROUP BY arrangement_id
      HAVING count(ends_on)=count(*) AND max(ends_on)<=${today} AND max(ends_on)>${today - reviewWindowDays}
    )
    SELECT e.id,u.id AS user_id,u.telegram_id,u.id=e.host_id AS as_host,e.end_day,
      CASE WHEN sent.outcome='sent' THEN 'reminder' ELSE 'invite' END AS kind
    FROM eligible e
    JOIN users u ON u.id IN (e.host_id,e.guest_id)
    JOIN users other ON other.id=CASE WHEN u.id=e.host_id THEN e.guest_id ELSE e.host_id END
    LEFT JOIN bot_notices sent ON sent.user_id=u.id AND sent.notice_key='experience:'||e.id||':invite'
    WHERE u.member_status='member' AND NOT u.is_banned AND u.telegram_id IS NOT NULL AND u.bot_dm_status IS DISTINCT FROM 'blocked'
      AND other.member_status='member' AND NOT other.is_banned
      AND NOT EXISTS (SELECT 1 FROM reviews r WHERE r.arrangement_id=e.id AND r.author_id=u.id)
      AND (sent.user_id IS NULL OR (sent.outcome='sent' AND e.end_day<=${today - 11} AND NOT EXISTS (
        SELECT 1 FROM bot_notices reminder WHERE reminder.user_id=u.id AND reminder.notice_key='experience:'||e.id||':reminder'
      )))
    ORDER BY e.end_day LIMIT ${limit}
  `;
}
