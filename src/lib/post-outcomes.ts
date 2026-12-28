/**
 * "Did you find someone?" When the last dates of a home or a search have passed and nobody recorded
 * anything, its owner is asked once. A yes leads to the stay, so both can still write a review.
 */
import { and, eq, isNull, sql } from "drizzle-orm";
import { getSql } from "@/db";
import { housingRequests, listings, postOutcomes, stays } from "@/db/schema";
import { mergeBlocks } from "./blocks";
import type { Block } from "./matching";
import { withPostOwnerLock, type Tx } from "./post-limits";
import { claimStay, PROMPT_DAYS, StayClaimError, type ClaimPeriod, type ClaimResult } from "./stay-claims";
import { recordStay, type GuestChoice } from "./stays";

/** Called when a post ends because its dates have passed. A post that ends again later is asked about again. */
export async function askAboutOutcome(tx: Tx, post: { kind: "offer" | "search"; id: number; owner: string }, passed: Block[]) {
  const last = mergeBlocks(passed).at(-1);
  if (!last) return;
  const [known] = await tx.execute(post.kind === "offer"
    ? sql`SELECT 1 FROM stays WHERE listing_id=${post.id} AND cancelled_at IS NULL AND NOT denied
        UNION ALL SELECT 1 FROM stay_claims WHERE listing_id=${post.id} LIMIT 1`
    : sql`SELECT 1 FROM housing_requests WHERE id=${post.id} AND jsonb_array_length(coalesce(covered_periods,'[]'::jsonb))>0
        UNION ALL SELECT 1 FROM stays WHERE guest_id=${post.owner} AND cancelled_at IS NULL AND NOT denied AND starts_on<${last.endDay} AND ends_on>${last.startDay}
        UNION ALL SELECT 1 FROM stay_claims c, jsonb_to_recordset(c.periods) AS p("startDay" integer,"endDay" integer)
          WHERE c.guest_id=${post.owner} AND p."startDay"<${last.endDay} AND coalesce(p."endDay",p."startDay"+1)>${last.startDay} LIMIT 1`);
  if (known) return;
  const column = sql.raw(post.kind === "offer" ? "listing_id" : "request_id");
  await tx.execute(sql`INSERT INTO post_outcomes (user_id,${column},start_day,end_day) VALUES (${post.owner},${post.id},${last.startDay},${last.endDay})
    ON CONFLICT (${column}) DO UPDATE SET id=gen_random_uuid(),start_day=excluded.start_day,end_day=excluded.end_day,answer=NULL,created_at=now()`);
}

const isId = (id: string) => /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id);
type Question = { id: string; kind: "offer" | "search"; title: string; city: string; startDay: number; endDay: number; answer: "yes" | "no" | null };

async function questions(userId: string, id?: string): Promise<Question[]> {
  const db = getSql();
  return db<Question[]>`
    SELECT o.id,CASE WHEN o.listing_id IS NULL THEN 'search' ELSE 'offer' END AS kind,coalesce(l.title,'') AS title,coalesce(l.city,r.city) AS city,
      o.start_day AS "startDay",o.end_day AS "endDay",o.answer
    FROM post_outcomes o LEFT JOIN listings l ON l.id=o.listing_id LEFT JOIN housing_requests r ON r.id=o.request_id
    WHERE o.user_id=${userId} AND ${id ? db`o.id=${id}` : db`o.answer IS NULL AND o.created_at>now()-${PROMPT_DAYS}*interval '1 day'`}
    ORDER BY o.end_day DESC,o.id`;
}

export const outcomeQuestion = async (id: string, userId: string) => isId(id) ? (await questions(userId, id))[0] ?? null : null;
/** For My Posts. */
export const openOutcomeQuestions = (userId: string) => questions(userId);

/** "No" can be changed to a yes later. */
export async function nobodyFound(id: string, userId: string) {
  if (!isId(id)) return false;
  const rows = await getSql()`UPDATE post_outcomes SET answer='no' WHERE id=${id} AND user_id=${userId} AND answer IS DISTINCT FROM 'yes' RETURNING id`;
  return rows.length > 0;
}

export type OutcomeAnswer = { guest: GuestChoice; period: ClaimPeriod } | { home: number; period: ClaimPeriod } | { home: "outside" };

/** Records who stayed, or asks the host whose home it was. The post then says Rented or Found. */
export async function someoneFound(id: string, userId: string, answer: OutcomeAnswer): Promise<{ stay?: number; claim?: ClaimResult } | "missing" | "answered" | "overlap"> {
  if (!isId(id)) return "missing";
  return withPostOwnerLock(userId, async tx => {
    const [question] = await tx.select().from(postOutcomes).where(and(eq(postOutcomes.id, id), eq(postOutcomes.userId, userId))).for("update");
    if (!question || ("guest" in answer) !== (question.listingId !== null)) return "missing";
    if (question.answer === "yes") return "answered";
    const answered = () => tx.update(postOutcomes).set({ answer: "yes" }).where(eq(postOutcomes.id, id));
    if ("guest" in answer) {
      const { startDay, endDay } = answer.period;
      if (endDay === null) throw new StayClaimError("Choose a move-in and a later move-out date.");
      const [taken] = await tx.select({ id: stays.id }).from(stays).where(and(eq(stays.listingId, question.listingId!), isNull(stays.cancelledAt), eq(stays.denied, false),
        sql`${stays.startsOn}<${endDay} AND ${stays.endsOn}>${startDay}`)).limit(1);
      if (taken) return "overlap";
      await answered();
      const stay = await recordStay(question.listingId!, userId, answer.guest, endDay, tx, startDay);
      await tx.update(listings).set({ status: "taken", updatedAt: Date.now() }).where(and(eq(listings.id, question.listingId!), eq(listings.status, "archived")));
      return { stay };
    }
    await answered();
    const claim = answer.home === "outside" ? undefined : await claimStay(tx, userId, answer.home, [answer.period]);
    await tx.update(housingRequests).set({ status: "found", updatedAt: Date.now() }).where(and(eq(housingRequests.id, question.requestId!), eq(housingRequests.status, "expired")));
    return { claim };
  });
}

/** Asked in the last week. Every message has its own key, so nobody is asked twice. */
export async function outcomesToAsk(limit: number) {
  return getSql()<(Question & { userId: string })[]>`
    SELECT o.id,o.user_id AS "userId",CASE WHEN o.listing_id IS NULL THEN 'search' ELSE 'offer' END AS kind,coalesce(l.title,'') AS title,
      coalesce(l.city,r.city) AS city,o.start_day AS "startDay",o.end_day AS "endDay",o.answer
    FROM post_outcomes o LEFT JOIN listings l ON l.id=o.listing_id LEFT JOIN housing_requests r ON r.id=o.request_id
    WHERE o.answer IS NULL AND o.created_at>now()-interval '7 days' AND coalesce(l.status,r.status)<>'hidden'
      AND NOT EXISTS (SELECT 1 FROM bot_notices n WHERE n.user_id=o.user_id AND n.notice_key='post-outcome:'||o.id AND n.outcome<>'blocked')
    ORDER BY o.created_at,o.id LIMIT ${limit}`;
}
