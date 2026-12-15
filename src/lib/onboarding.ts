import { and, eq, isNull, ne, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { users, type User } from "@/db/schema";
import { findInviter } from "./invites";
import type { ProfilePromptKey } from "./profile-prompts";
import type { ApplicationProfile } from "./application-profile";
import { normaliseApplicationSocialLink } from "./social-link";
import { profilePortraitImage } from "./profile-portrait-image";
import { lionAvatarsEnabled, lionAvatarUrl, type ProfilePortraitChange } from "./lion-avatars";
import { hasAcceptedOnboarding, onboardingReady } from "./onboarding-progress";
import { telegramCommunityStatus } from "./telegram-community";

type Outcome = { ok: true } | { ok: false; message: string };

export async function saveOnboardingProfile(
  user: User,
  code: string | null,
  profile: {
    name: string;
    application: Omit<ApplicationProfile, "referralSource">;
    profileAnswer?: { prompt: ProfilePromptKey; answer: string };
  } & ProfilePortraitChange,
): Promise<Outcome> {
  if (user.memberStatus === "rejected") return { ok: false, message: "Your request to join wasn’t approved." };

  const social = normaliseApplicationSocialLink(profile.application.socialUrl);
  if ("error" in social) return { ok: false, message: social.error };

  let invitedById: string | undefined;
  if (code && user.memberStatus === "pending" && !user.invitedById) {
    const inviter = await findInviter(code);
    if (!inviter) return { ok: false, message: "This invite link doesn’t work any more." };
    if (inviter.id === user.id) return { ok: false, message: "That’s your own invite link." };
    invitedById = inviter.id;
  }

  const image = profilePortraitImage(profile);
  const now = new Date();
  const [saved] = await getDb().update(users).set({
    name: profile.name,
    applicationProfile: {
      ...profile.application,
      ...(user.applicationProfile?.referralSource ? { referralSource: user.applicationProfile.referralSource } : {}),
      socialUrl: social.url,
    },
    ...(profile.profileAnswer ? {
      profileAnswers: sql`${users.profileAnswers} || ${JSON.stringify({ [profile.profileAnswer.prompt]: profile.profileAnswer.answer })}::jsonb`,
    } : {}),
    ...(image !== undefined ? { image } : lionAvatarsEnabled()
      ? { image: sql`coalesce(${users.image}, ${lionAvatarUrl("classic")})` } : {}),
    ...(invitedById ? { invitedById: sql`coalesce(${users.invitedById}, ${invitedById})` } : {}),
    onboardingProfileAt: sql`coalesce(${users.onboardingProfileAt}, ${now.toISOString()}::timestamptz)`,
    updatedAt: now,
  }).where(and(eq(users.id, user.id), eq(users.isBanned, false),
    ne(users.memberStatus, "rejected"), isNull(users.onboardingCompletedAt)))
    .returning({ id: users.id });
  return saved || user.onboardingCompletedAt
    ? { ok: true } : { ok: false, message: "Couldn’t save your profile. Reload and try again." };
}

export async function acceptHouseRules(user: User, code: string | null): Promise<Outcome> {
  if (!user.onboardingProfileAt || user.memberStatus === "rejected") {
    return { ok: false, message: "Complete your profile before accepting the House Rules." };
  }
  let invitedById: string | undefined;
  if (code && user.memberStatus === "pending" && !user.invitedById) {
    const inviter = await findInviter(code);
    if (!inviter || inviter.id === user.id) return { ok: false, message: "This invite link doesn’t work any more." };
    invitedById = inviter.id;
  }

  const now = new Date();
  const [saved] = await getDb().update(users).set({
    houseRulesAcceptedAt: sql`coalesce(${users.houseRulesAcceptedAt}, ${now.toISOString()}::timestamptz)`,
    ...(invitedById ? { invitedById: sql`coalesce(${users.invitedById}, ${invitedById})` } : {}),
    updatedAt: now,
  }).where(and(eq(users.id, user.id), eq(users.isBanned, false), ne(users.memberStatus, "rejected")))
    .returning();
  if (!saved) return { ok: false, message: "Couldn’t save your acceptance. Try again." };
  return checkCommunityAccess(saved);
}

export async function checkCommunityAccess(user: User, code: string | null = null): Promise<Outcome> {
  if (user.isBanned || user.memberStatus === "rejected") return { ok: false, message: "You can’t continue right now." };
  if (user.communityEntrySource || (user.memberStatus === "member" && !user.communityActivationRequired)) return { ok: true };
  const invitedById = user.invitedById ?? (code ? (await findInviter(code))?.id : null);
  if (code && (!invitedById || invitedById === user.id)) return { ok: false, message: "This invite link doesn’t work any more." };
  const status = invitedById ? "member" : await telegramCommunityStatus(user);
  if (status === "member") {
    const [eligible] = await getDb().update(users).set({
      communityEntrySource: invitedById ? "invitation" : "telegram",
      ...(invitedById ? { invitedById: sql`coalesce(${users.invitedById}, ${invitedById})` } : {}),
      updatedAt: new Date(),
    }).where(and(eq(users.id, user.id), ne(users.memberStatus, "rejected"), eq(users.isBanned, false)))
      .returning({ id: users.id });
    if (eligible) return { ok: true };
    return { ok: false, message: "Your account status changed. Reload the page to continue." };
  }
  return status === "outside"
    ? { ok: false, message: "We couldn’t find you in the SimbaCasa Telegram group. If a member invited you, open their link to continue." }
    : { ok: false, message: "We couldn’t check your Telegram membership right now. Please try again shortly." };
}

export async function finishOnboarding(user: User): Promise<Outcome> {
  if (!onboardingReady(user)) return { ok: false, message: "Finish your profile, House Rules and identity verification first." };
  if (user.onboardingCompletedAt) return { ok: true };
  const [saved] = await getDb().update(users).set({ onboardingCompletedAt: new Date(), updatedAt: new Date() })
    .where(and(eq(users.id, user.id), eq(users.memberStatus, "member"), eq(users.idCheckStatus, "verified"),
      eq(users.isBanned, false), isNull(users.onboardingCompletedAt))).returning({ id: users.id });
  return saved ? { ok: true } : { ok: false, message: "Your account status changed. Reload the page to continue." };
}
