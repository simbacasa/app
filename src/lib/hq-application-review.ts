import { communityActivationPending } from "./community-activation-policy";
import { accountEmailNeeded, canSubmitIdentity, hasAcceptedOnboarding, onboardingReady } from "./onboarding-progress";

type Applicant = Parameters<typeof canSubmitIdentity>[0] & {
  idCheckStatus: string;
  applicationFollowupRequestedAt: Date | null;
  applicationFollowupAnsweredAt: Date | null;
};

export const providerApprovalPending = "Provider approved · SimbaCasa update pending";

export const diditReviewNeeded = "Needs review in Didit";

/** provider is what the provider says right now, in Didit's words. */
export function applicationIdentityStatus(status: string, attempt?: string, provider?: string | null, diditReview = false) {
  if (status === "verified") return "Verified";
  if (provider === "Approved" || attempt === "verified") return providerApprovalPending;
  if (provider === "Declined") return "Unsuccessful";
  if (provider === "Expired" || provider === "Abandoned" || provider === "Kyc Expired" || attempt === "expired") return "Expired";
  if (provider === "Not Started") return "Not started";
  if (provider === "In Progress" || provider === "Awaiting User" || provider === "Resubmitted") return "Awaiting applicant";
  if (provider === "In Review" || (!provider && diditReview)) return diditReviewNeeded;
  if (provider === "Processing") return "Processing";
  if (attempt === "pending") return "Pending";
  if (attempt === "inconclusive") return "Needs another check";
  if (status === "rejected") return "Unsuccessful";
  if (status === "submitted") return "Awaiting manual review";
  return "Not started";
}

export function identityStatusExplanation(identity: ReturnType<typeof applicationIdentityStatus>) {
  switch (identity) {
    case providerApprovalPending: return "The provider approval has yet to be recorded in SimbaCasa. SimbaCasa checks again when the applicant opens the page, and once a day.";
    case diditReviewNeeded: return "Didit flagged this check. Approve or decline it in Didit.";
    case "Expired": return "The applicant needs to restart identity verification.";
    case "Awaiting applicant": return "The applicant needs to finish the identity check.";
    case "Processing": return "Waiting for the verification result.";
    case "Pending": return "The verification result is pending. Check the current status.";
    case "Unsuccessful":
    case "Needs another check": return "Identity verification did not pass. The applicant needs another check.";
    default: return "Identity verification must be completed first.";
  }
}

export function applicationApprovalBlocker(person: Applicant, attempt?: string, manualCheck = false, provider?: string | null, diditReview = false) {
  if (person.applicationFollowupRequestedAt && !person.applicationFollowupAnsweredAt) {
    return "Waiting for the applicant to answer the follow-up question.";
  }
  if (manualCheck) return "Review the submitted identity check first.";
  // The legacy approval route does not require identity or email for the community decision.
  if (!person.communityActivationRequired && !person.invitedById) return null;
  const identity = applicationIdentityStatus(person.idCheckStatus, attempt, provider, diditReview);
  if (identity !== "Verified") return identityStatusExplanation(identity);
  if (!canSubmitIdentity(person) || !person.joinRequestedAt || (person.communityActivationRequired && !person.communityEntrySource)) {
    return "The application is incomplete. Check the admission route and onboarding details.";
  }
  return null;
}

type ReviewOptions = { community: boolean; manualCheck: boolean; attempt?: string; providerStatus?: string | null; diditReview?: boolean };

export function applicationReviewCase(person: Applicant, { community, manualCheck, attempt, providerStatus, diditReview }: ReviewOptions) {
  const identity = applicationIdentityStatus(person.idCheckStatus, attempt, providerStatus, diditReview);
  const approvalBlocker = applicationApprovalBlocker(person, attempt, manualCheck, providerStatus, diditReview);
  return { identity, approvalBlocker, nextStep: nextReviewStep(person, community, manualCheck, identity, approvalBlocker) } as const;
}

function nextReviewStep(
  person: Applicant,
  community: boolean,
  manualCheck: boolean,
  identity: ReturnType<typeof applicationIdentityStatus>,
  approvalBlocker: string | null,
) {
  if (person.memberStatus === "rejected") return { kind: "closed", label: "Application declined" } as const;
  if ((community || manualCheck) && person.applicationFollowupRequestedAt && !person.applicationFollowupAnsweredAt) {
    return { kind: "followup", label: "Applicant · Reply to the follow-up" } as const;
  }
  if (manualCheck) return { kind: "manual", label: "HQ · Review submitted identity check" } as const;
  if (community && !approvalBlocker) return { kind: "ready", label: "HQ · Review application" } as const;
  switch (identity) {
    case providerApprovalPending: return { kind: "sync", label: "HQ · Check verification sync" } as const;
    case diditReviewNeeded: return { kind: "provider", label: "HQ · Review the check in Didit" } as const;
    case "Pending":
    case "Processing": return { kind: "provider", label: "Provider · Verification pending" } as const;
    case "Expired":
    case "Unsuccessful":
    case "Needs another check": return { kind: "applicant", label: "Applicant · Restart identity verification" } as const;
    case "Awaiting applicant": return { kind: "applicant", label: "Applicant · Finish identity verification" } as const;
    case "Awaiting manual review": return { kind: "manual", label: "HQ · Review submitted identity check" } as const;
    case "Verified": return community
      ? { kind: "hq", label: "HQ · Check application details" } as const
      : { kind: "closed", label: "Identity verified" } as const;
    default: return { kind: "applicant", label: "Applicant · Start identity verification" } as const;
  }
}

type ReviewTiming = Applicant & { idCheckedAt: Date | null };
type AttemptTiming = { status: string; resolvedAt: Date | null; expiresAt: Date };

export function applicationReviewTiming(
  person: ReviewTiming,
  review: ReturnType<typeof applicationReviewCase>,
  manualSubmittedAt?: Date | null,
  attempt?: AttemptTiming,
  now = new Date(),
) {
  const followupRequested = person.applicationFollowupRequestedAt;
  const followupAnswered = followupRequested ? person.applicationFollowupAnsweredAt : null;
  const latest = (initial: Date, ...dates: (Date | null | undefined)[]) =>
    dates.reduce<Date>((result, candidate) => candidate && candidate > result ? candidate : result, initial);

  let since: Date | null = null;
  let label = "Waiting since";
  if (review.nextStep.kind === "ready" && person.joinRequestedAt) {
    const identityRequired = person.communityActivationRequired || Boolean(person.invitedById);
    if (!identityRequired) {
      since = latest(person.joinRequestedAt, followupAnswered);
    } else if (person.idCheckedAt) {
      const onboardingSteps = person.onboardingProfileAt && person.houseRulesAcceptedAt
        ? latest(person.onboardingProfileAt, person.houseRulesAcceptedAt) : null;
      const onboarding = onboardingSteps && person.onboardingCompletedAt
        ? (onboardingSteps < person.onboardingCompletedAt ? onboardingSteps : person.onboardingCompletedAt)
        : onboardingSteps ?? person.onboardingCompletedAt;
      if (onboarding) since = latest(person.joinRequestedAt, person.idCheckedAt, onboarding, followupAnswered);
    }
    label = "Ready since";
  } else if (review.nextStep.kind === "followup") {
    since = followupRequested;
  } else if (review.nextStep.kind === "manual" && manualSubmittedAt) {
    since = latest(manualSubmittedAt, followupAnswered);
    label = "Ready since";
  } else if (review.nextStep.kind === "sync" && attempt?.status === "verified") {
    since = attempt.resolvedAt;
  } else if (review.nextStep.kind === "applicant" && review.identity === "Expired") {
    if (attempt?.status === "expired") since = attempt.resolvedAt;
    else if (attempt?.status === "pending" && attempt.expiresAt <= now) since = attempt.expiresAt;
  }
  return since && since <= now ? { since, label } : null;
}

/** Explains the recorded next step without altering eligibility or requiring a contribution. */
export function approvedMemberActivationStatus(person: Parameters<typeof onboardingReady>[0]) {
  if (person.isBanned || person.memberStatus !== "member" || onboardingReady(person)) return null;
  const activationPending = communityActivationPending(person);
  if (accountEmailNeeded(person) || (activationPending && !person.accountEmailVerifiedAt)) {
    return "Waiting for email confirmation";
  }
  if (person.idCheckStatus !== "verified") return "Waiting for identity verification";
  if (!hasAcceptedOnboarding(person)) return "Waiting for profile setup or House Rules acceptance";
  return activationPending ? "Waiting for the member to activate their profile" : null;
}
