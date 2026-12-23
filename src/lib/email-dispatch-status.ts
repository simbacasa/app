export const emailRetryStates = ["retry", "retry-credits", "retry-quota"] as const;
export type EmailDispatchState = typeof emailRetryStates[number] | "sending" | "review" | "accepted" | "failed";

export function isEmailDispatchRetry(state: EmailDispatchState) {
  return emailRetryStates.some(retry => retry === state);
}

export const staleEmailAttemptMs = 10 * 60_000;

export function emailDispatchStatus(dispatch: { state: EmailDispatchState; attemptedAt: Date } | null,
  now = new Date()) {
  switch (dispatch?.state) {
    case "accepted":
      return { label: "Sent to provider", detail: "Check Zoho delivery logs for inbox delivery or a bounce." };
    case "retry-credits":
      return { label: "Retrying", detail: "Zoho credits are exhausted or expired. Check the credit balance. The queue will retry automatically." };
    case "retry-quota":
      return { label: "Retrying", detail: "Zoho reached a sending limit. Check customer validation and the daily limit." };
    case "retry":
      return { label: "Retrying", detail: "The provider rejected the attempt. Check service status and sending credentials if retries continue." };
    case "failed":
      return { label: "Failed", detail: "The provider rejected the request. Check the sender, recipient and payload in Zoho before resending." };
    case "review":
      return { label: "Manual review", detail: "Check provider logs before resending. The provider may already have accepted this email." };
    case "sending":
      if (now.getTime() - dispatch.attemptedAt.getTime() >= staleEmailAttemptMs) {
        return { label: "Manual review", detail: "The send did not record an outcome. Check provider logs before resending." };
      }
  }
  return { label: "Pending", detail: "Waiting for a send attempt. Check the worker and inbox configuration if this persists." };
}
