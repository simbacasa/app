import { communityActivationPending } from "./community-activation-policy";
import type { User } from "@/db/schema";

type Progress = Pick<User, "onboardingProfileAt" | "houseRulesAcceptedAt" | "onboardingCompletedAt">
  & Partial<Pick<User, "communityActivationRequired" | "communityActivatedAt" | "communityEntrySource">>;

export function hasAcceptedOnboarding(user: Progress): boolean {
  return Boolean(user.onboardingCompletedAt || (user.onboardingProfileAt && user.houseRulesAcceptedAt));
}

type AccountEmailProgress = Partial<Pick<User, "accountEmailRequired" | "accountEmailVerifiedAt">>;

export function accountEmailNeeded(user: AccountEmailProgress): boolean {
  return user.accountEmailRequired === true && !user.accountEmailVerifiedAt;
}

export function onboardingReady(user: Progress & Pick<User, "memberStatus" | "idCheckStatus" | "isBanned"> & AccountEmailProgress): boolean {
  return !user.isBanned && user.memberStatus === "member"
    && user.idCheckStatus === "verified" && hasAcceptedOnboarding(user) && !accountEmailNeeded(user) && !communityActivationPending(user);
}

type ApplicationAdmission = Pick<User, "invitedById"> &
  Partial<Pick<User, "communityEntrySource" | "joinRequestedAt" | "onboardingProfileAt">>;

export function hasApplicationInvitation(user: ApplicationAdmission): boolean {
  return Boolean(user.invitedById || user.communityEntrySource === "invitation");
}

export function canResumeApplication(user: ApplicationAdmission): boolean {
  return Boolean(user.joinRequestedAt || hasApplicationInvitation(user) || user.communityEntrySource === "telegram");
}

export function needsApplicationInvitation(user: ApplicationAdmission & Pick<User, "memberStatus">): boolean {
  return user.memberStatus === "pending" && !canResumeApplication(user);
}

export function canSubmitIdentity(user: Progress & ApplicationAdmission & Pick<User, "memberStatus" | "isBanned">): boolean {
  return !user.isBanned && hasAcceptedOnboarding(user) &&
    (user.memberStatus === "member" || (user.memberStatus === "pending" && canResumeApplication(user)));
}

/** Existing members keep their access. Applicants complete admission before browsing private posts. */
export function awaitingMarketplaceAdmission(user: Parameters<typeof onboardingReady>[0]): boolean {
  return user.isBanned || user.memberStatus !== "member" || communityActivationPending(user) || accountEmailNeeded(user) || (!user.onboardingCompletedAt && !onboardingReady(user));
}

export function marketplaceApplicationStep(user: Pick<User,
  "memberStatus" | "joinRequestedAt" | "idCheckStatus" | "onboardingProfileAt" | "houseRulesAcceptedAt" | "communityEntrySource"
>) {
  if (user.memberStatus === "member") return "activate";
  if (user.joinRequestedAt || user.idCheckStatus === "submitted") return "review";
  return user.onboardingProfileAt || user.houseRulesAcceptedAt || user.communityEntrySource ? "continue" : "apply";
}
