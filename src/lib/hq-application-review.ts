import { canSubmitIdentity } from "./onboarding-progress";

type Applicant = Parameters<typeof canSubmitIdentity>[0] & {
  idCheckStatus: string;
  applicationFollowupRequestedAt: Date | null;
  applicationFollowupAnsweredAt: Date | null;
};

export function applicationIdentityStatus(status: string, attempt?: string) {
  if (status === "verified") return "Verified";
  if (attempt === "expired") return "Expired";
  if (attempt === "pending") return "Processing";
  if (attempt === "inconclusive" || status === "rejected") return "Needs another check";
  if (status === "submitted") return "Awaiting manual review";
  return "Incomplete";
}

export function applicationApprovalBlocker(person: Applicant, attempt?: string, manualCheck = false) {
  if (person.applicationFollowupRequestedAt && !person.applicationFollowupAnsweredAt) {
    return "Waiting for the applicant to answer the follow-up question.";
  }
  if (manualCheck) return "Review the submitted identity check first.";
  // The legacy approval route does not require identity or email for the community decision.
  if (!person.communityActivationRequired && !person.invitedById) return null;
  const identity = applicationIdentityStatus(person.idCheckStatus, attempt);
  if (identity === "Expired") return "The applicant needs to restart identity verification.";
  if (identity === "Processing") return "Waiting for the verification result.";
  if (identity === "Needs another check") return "Identity verification did not pass. The applicant needs another check.";
  if (identity !== "Verified") return "Identity verification must be completed first.";
  if (!canSubmitIdentity(person) || !person.joinRequestedAt || (person.communityActivationRequired && !person.communityEntrySource)) {
    return "The application is incomplete. Check the admission route and onboarding details.";
  }
  return null;
}
