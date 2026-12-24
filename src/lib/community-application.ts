import { and, eq, isNull, ne } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { users, type User } from "@/db/schema";
import { accountEmailInput, prepareAccountEmail } from "./account-email";
import { APPLICATION_MOTIVATION_MAX, applicationQuestionKeys, saveApplicationAnswer } from "./application-profile";
import { checkCommunityAccess } from "./onboarding";
import { normaliseApplicationSocialLink } from "./social-link";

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

export async function submitCommunityApplication(user: User, input: z.infer<typeof communityApplicationSchema>) {
  const access = await checkCommunityAccess(user, input.code);
  if (!access.ok) return { status: access.code ?? "invalid-invitation" } as const;
  const result = await getDb().transaction(async tx => {
    const [current] = await tx.select().from(users).where(and(eq(users.id, user.id), eq(users.isBanned, false),
      ne(users.memberStatus, "rejected"), isNull(users.onboardingCompletedAt))).for("update");
    if (!current) return { status: "unavailable" } as const;
    // The application keeps an address that is already confirmed.
    const delivery = current.accountEmail && current.accountEmailVerifiedAt
      ? { status: "verified" } as const
      : await prepareAccountEmail(tx, current, input.email);
    if (delivery.status === "unavailable") return { status: "email-unavailable" } as const;
    if (delivery.status === "wait") return delivery;
    const now = new Date();
    const [saved] = await tx.update(users).set({
      applicationProfile: {
        ...saveApplicationAnswer(current.applicationProfile, input.motivation, input.question),
        socialUrl: input.socialUrl === undefined ? current.applicationProfile?.socialUrl ?? null : input.socialUrl,
      },
      accountEmailRequired: true,
      onboardingProfileAt: current.onboardingProfileAt ?? now,
      houseRulesAcceptedAt: current.houseRulesAcceptedAt ?? now,
      updatedAt: now,
    }).where(eq(users.id, user.id)).returning();
    return { status: "submitted", saved, delivery } as const;
  });
  return result;
}
