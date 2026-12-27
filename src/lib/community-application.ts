import { and, eq, isNull, ne, sql } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { users, type User } from "@/db/schema";
import { accountEmailInput, prepareAccountEmail } from "./account-email";
import { APPLICATION_MOTIVATION_MAX, applicationQuestionKeys, completeApplicationJourney, saveApplicationAnswer } from "./application-profile";
import { checkCommunityAccess } from "./onboarding";
import { PROFILE_ANSWER_MAX } from "./profile-text";
import { profilePromptKeys } from "./profile-prompts";
import { APPLICATION_SOCIAL_LINK_MAX, normaliseApplicationSocialLink } from "./social-link";

const promptSchema = z.enum(profilePromptKeys);
export const applicationJourneyDraftSchema = z.object({
  step: z.number().int().min(0).max(5),
  motivation: z.string().max(APPLICATION_MOTIVATION_MAX),
  prompt: promptSchema.optional(),
  answers: z.partialRecord(promptSchema, z.string().max(PROFILE_ANSWER_MAX)),
  email: z.string().max(254),
  socialUrl: z.string().max(APPLICATION_SOCIAL_LINK_MAX),
});
export const littleThingSchema = z.object({
  prompt: promptSchema,
  answer: z.string().trim().min(1).max(PROFILE_ANSWER_MAX),
});

export async function saveCommunityApplicationDraft(user: User, code: string | null, draft: z.infer<typeof applicationJourneyDraftSchema>) {
  if (user.memberStatus !== "pending" || user.joinRequestedAt) return false;
  const access = await checkCommunityAccess(user, code);
  if (!access.ok) return false;
  const [saved] = await getDb().update(users).set({
    applicationProfile: sql`coalesce(${users.applicationProfile}, '{"motivation":"","socialUrl":null}'::jsonb) || ${JSON.stringify({ draft })}::jsonb`,
    updatedAt: new Date(),
  }).where(and(eq(users.id, user.id), eq(users.memberStatus, "pending"), eq(users.isBanned, false),
    isNull(users.joinRequestedAt), isNull(users.onboardingProfileAt))).returning({ id: users.id });
  return Boolean(saved);
}

export const communityApplicationSchema = z.object({
  question: z.enum(applicationQuestionKeys).optional(),
  motivation: z.string().trim().min(1).max(APPLICATION_MOTIVATION_MAX),
  email: accountEmailInput,
  socialUrl: z.string().nullable().transform((input, ctx) => {
    const link = normaliseApplicationSocialLink(input);
    if ("error" in link) {
      ctx.addIssue({ code: "custom", message: link.error });
      return z.NEVER;
    }
    return link.url;
  }).optional(),
  accepted: z.literal(true),
  code: z.string().trim().min(1).max(64).nullable(),
  de: z.boolean().optional(),
});

export async function submitCommunityApplication(user: User, input: z.infer<typeof communityApplicationSchema> & { littleThing?: z.infer<typeof littleThingSchema> }) {
  const access = await checkCommunityAccess(user, input.code);
  if (!access.ok) return { status: access.code ?? "invalid-invitation" } as const;
  const result = await getDb().transaction(async tx => {
    const [current] = await tx.select().from(users).where(and(eq(users.id, user.id), eq(users.isBanned, false),
      ne(users.memberStatus, "rejected"), isNull(users.onboardingCompletedAt))).for("update");
    if (!current || (input.littleThing && (current.memberStatus !== "pending" || current.joinRequestedAt))) return { status: "unavailable" } as const;
    // The application keeps an address that is already confirmed.
    const delivery = current.accountEmail && current.accountEmailVerifiedAt
      ? { status: "verified" } as const
      : await prepareAccountEmail(tx, current, input.email);
    if (delivery.status === "unavailable") return { status: "email-unavailable" } as const;
    if (delivery.status === "wait") return delivery;
    const now = new Date();
    const [saved] = await tx.update(users).set({
      applicationProfile: {
        ...(input.littleThing
          ? completeApplicationJourney(current.applicationProfile, input.motivation, input.littleThing)
          : saveApplicationAnswer(current.applicationProfile, input.motivation, input.question)),
        socialUrl: input.socialUrl === undefined ? current.applicationProfile?.socialUrl ?? null : input.socialUrl,
      },
      // The form says this answer appears on the profile. The motivation and link stay with the team.
      ...(input.littleThing ? {
        profileAnswers: { ...current.profileAnswers, [input.littleThing.prompt]: input.littleThing.answer },
      } : {}),
      accountEmailRequired: true,
      onboardingProfileAt: current.onboardingProfileAt ?? now,
      houseRulesAcceptedAt: current.houseRulesAcceptedAt ?? now,
      updatedAt: now,
    }).where(eq(users.id, user.id)).returning();
    return { status: "submitted", saved, delivery } as const;
  });
  return result;
}
