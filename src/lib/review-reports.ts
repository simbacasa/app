import { getSql } from "@/db";
import { reviewRemovalReasons, type ReviewRemovalReason } from "./experience-questions";
import { onReviewDecision, onWriterAsked } from "./stay-news";

/**
 * A member reports a review about them (Boris, 28 Dec 2026). HQ can ask the writer for their side, then removes
 * the review or keeps it, and both hear what was decided. If the report says the stay never took place, the review
 * is hidden from the first report until HQ has decided.
 */

/** The team's open question to the person who wrote this stay's review. */
export async function openWriterQuestion(arrangement: string, member: string) {
  const [row] = await getSql()<{ review_id: number; question: string; side: string | null }[]>`
    SELECT p.review_id,p.writer_question AS question,p.writer_side AS side FROM reports p JOIN reviews r ON r.id=p.review_id
    WHERE r.arrangement_id=${arrangement} AND r.author_id=${member} AND p.status='open' AND p.writer_asked_at IS NOT NULL
    ORDER BY p.id DESC LIMIT 1`;
  return row ?? null;
}

export async function saveWriterSide(review: number, member: string, side: string) {
  const rows = await getSql()`UPDATE reports p SET writer_side=${side} FROM reviews r
    WHERE r.id=p.review_id AND r.id=${review} AND r.author_id=${member} AND p.status='open' AND p.writer_asked_at IS NOT NULL RETURNING p.id`;
  return rows.length > 0;
}

export async function askWriter(report: number, question: string, actor: string) {
  const asked = await getSql().begin(async tx => {
    const rows = await tx`UPDATE reports p SET writer_question=${question},writer_asked_at=now(),in_progress=true FROM reviews r
      WHERE p.id=${report} AND r.id=p.review_id AND r.author_id IS NOT NULL AND p.status='open' AND p.writer_asked_at IS NULL RETURNING p.id`;
    if (rows.length) await tx`INSERT INTO hq_audit (actor_id,action,target) VALUES (${actor},'review-writer-asked',${String(report)})`;
    return rows.length > 0;
  });
  return asked ? () => onWriterAsked(report) : null;
}

/** Returns what to do next, telling both, or null if someone else has already decided. */
export async function decideReviewReport(report: number, reason: ReviewRemovalReason | null, actor: string) {
  const decided = await getSql().begin(async tx => {
    const [row] = await tx<{ review_id: number; stay_denied: boolean }[]>`UPDATE reports SET status=${reason ? "actioned" : "dismissed"},resolved_at=${Date.now()}
      WHERE id=${report} AND status='open' AND review_id IS NOT NULL RETURNING review_id,stay_denied`;
    if (!row) return false;
    if (reason) await tx`UPDATE reviews SET hidden_at=coalesce(hidden_at,now()),hq_seen_at=coalesce(hq_seen_at,now()) WHERE id=${row.review_id}`;
    else if (row.stay_denied) await tx`UPDATE reviews SET hidden_at=NULL WHERE id=${row.review_id}`;
    await tx`INSERT INTO hq_audit (actor_id,action,target,reason)
      VALUES (${actor},${reason ? "review-removed" : "review-kept"},${String(row.review_id)},${reason && reviewRemovalReasons[reason].hq})`;
    return true;
  });
  return decided ? () => onReviewDecision(report, reason) : null;
}
