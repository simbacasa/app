import { and, eq, isNotNull, isNull, or } from "drizzle-orm";
import { getDb } from "@/db";
import { users } from "@/db/schema";

export const FOLLOWUP_QUESTION_LIMIT = 500;
export const FOLLOWUP_ANSWER_LIMIT = 2000;

export async function requestApplicationInformation(userId: string, value: string) {
  const question = value.trim();
  if (!question || question.length > FOLLOWUP_QUESTION_LIMIT) return false;
  const now = new Date();
  const [record] = await getDb().update(users).set({
    applicationFollowupQuestion: question, applicationFollowupRequestedAt: now,
    applicationFollowupAnswer: null, applicationFollowupAnsweredAt: null, updatedAt: now,
  }).where(and(
    eq(users.id, userId), eq(users.memberStatus, "pending"), eq(users.isBanned, false),
    isNotNull(users.joinRequestedAt),
    or(isNull(users.applicationFollowupRequestedAt), isNotNull(users.applicationFollowupAnsweredAt)),
  )).returning({ id: users.id });
  return Boolean(record);
}

export async function answerApplicationInformation(userId: string, requestedAt: Date, value: string) {
  const answer = value.trim();
  if (!answer || answer.length > FOLLOWUP_ANSWER_LIMIT || !Number.isFinite(requestedAt.getTime())) return false;
  const now = new Date();
  const [record] = await getDb().update(users).set({
    applicationFollowupAnswer: answer, applicationFollowupAnsweredAt: now, updatedAt: now,
  }).where(and(
    eq(users.id, userId), eq(users.memberStatus, "pending"), eq(users.isBanned, false),
    eq(users.applicationFollowupRequestedAt, requestedAt), isNull(users.applicationFollowupAnsweredAt),
  )).returning({ id: users.id });
  return Boolean(record);
}
