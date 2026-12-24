import { canSubmitIdentity } from "./onboarding-progress";

type Applicant = Parameters<typeof canSubmitIdentity>[0] & {
  idCheckStatus: string;
  applicationFollowupRequestedAt: Date | null;
  applicationFollowupAnsweredAt: Date | null;
};

export function applicationIdentityStatus(status: string, attempt?: string, didit?: string | null) {
  if (status === "verified") return "Verified";
  if (didit === "Approved" || attempt === "verified") return "Awaiting sync";
  if (didit === "Declined") return "Unsuccessful";
  if (didit === "Expired" || didit === "Abandoned" || didit === "Kyc Expired" || attempt === "expired") return "Expired";
  if (didit === "Not Started") return "Not started";
  if (didit === "In Progress" || didit === "Awaiting User" || didit === "Resubmitted") return "Awaiting applicant";
  if (didit === "In Review") return "Processing";
  if (attempt === "pending") return "Pending";
  if (attempt === "inconclusive") return "Needs another check";
  if (status === "rejected") return "Unsuccessful";
  if (status === "submitted") return "Awaiting manual review";
  return "Not started";
}

export function identityStatusExplanation(identity: ReturnType<typeof applicationIdentityStatus>) {
  switch (identity) {
    case "Awaiting sync": return "The provider approval has yet to be recorded in SimbaCasa. Check signed webhook delivery.";
    case "Expired": return "The applicant needs to restart identity verification.";
    case "Awaiting applicant": return "The applicant needs to finish a step with Didit.";
    case "Processing": return "Waiting for the verification result.";
    case "Pending": return "The verification result is pending. Check Didit for the current status.";
    case "Unsuccessful":
    case "Needs another check": return "Identity verification did not pass. The applicant needs another check.";
    default: return "Identity verification must be completed first.";
  }
}

export function applicationApprovalBlocker(person: Applicant, attempt?: string, manualCheck = false, didit?: string | null) {
  if (person.applicationFollowupRequestedAt && !person.applicationFollowupAnsweredAt) {
    return "Waiting for the applicant to answer the follow-up question.";
  }
  if (manualCheck) return "Review the submitted identity check first.";
  // The legacy approval route does not require identity or email for the community decision.
  if (!person.communityActivationRequired && !person.invitedById) return null;
  const identity = applicationIdentityStatus(person.idCheckStatus, attempt, didit);
  if (identity !== "Verified") return identityStatusExplanation(identity);
  if (!canSubmitIdentity(person) || !person.joinRequestedAt || (person.communityActivationRequired && !person.communityEntrySource)) {
    return "The application is incomplete. Check the admission route and onboarding details.";
  }
  return null;
}
