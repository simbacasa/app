import type { User } from "@/db/schema";

type Progress = Pick<User, "onboardingProfileAt" | "houseRulesAcceptedAt" | "onboardingCompletedAt">;

export function hasAcceptedOnboarding(user: Progress): boolean {
  return Boolean(user.onboardingCompletedAt || (user.onboardingProfileAt && user.houseRulesAcceptedAt));
}

export function onboardingReady(user: Progress & Pick<User, "memberStatus" | "idCheckStatus" | "isBanned">): boolean {
  return !user.isBanned && user.memberStatus === "member"
    && user.idCheckStatus === "verified" && hasAcceptedOnboarding(user);
}

export function canSubmitIdentity(user: Progress & Pick<User, "memberStatus" | "invitedById" | "isBanned">): boolean {
  return !user.isBanned && hasAcceptedOnboarding(user) &&
    (user.memberStatus === "member" || (user.memberStatus === "pending" && Boolean(user.invitedById)));
}

/** Existing members keep their access. Applicants complete admission before browsing private posts. */
export function awaitingMarketplaceAdmission(user: Parameters<typeof onboardingReady>[0]): boolean {
  return user.isBanned || user.memberStatus !== "member" || (!user.onboardingCompletedAt && !onboardingReady(user));
}
