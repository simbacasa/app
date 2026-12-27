import type { EmailLanguage, EmailScenario } from "./render";

export const communityEmailLanguage = "en" as const;

export const emailPurpose = {
  "search-alert": "community",
  "verify-email": "community",
  "ready-to-join": "community",
  "shared-invitation-verify": "community",
  "shared-invitation": "community",
  "membership-contract": "contract",
  "renewal-reminder-30": "disclosure-review",
  "renewal-reminder-7": "disclosure-review",
  "membership-reactivated": "community",
  "membership-ending": "community",
  "membership-ended-posts": "community",
  "payment-failed": "disclosure-review",
  "payment-failed-reminder": "disclosure-review",
  "refund-confirmed": "declaration",
  "membership-removed": "declaration",
  "payment-returned": "declaration",
  "account-inactive": "community",
  "application-followup": "community",
  "identity-retry": "community",
  "id-photos-expired": "community",
  "application-declined": "community",
  "invitation-request": "community",
  "stay-recorded": "community",
  "stay-cancelled": "community",
  "stay-changed": "community",
  "stay-denied": "community",
  "membership-continued": "community",
  "launch-ending": "community",
  "launch-ended": "community",
  "account-suspended": "community",
  "account-restored": "community",
  "post-hidden": "community",
  "post-restored": "community",
  "unpaid-ended": "disclosure-review",
  "cancellation-received": "declaration",
  "cancellation-confirmed": "declaration",
  "withdrawal-received": "declaration",
  "posts-grace": "community",
  "posts-paused": "community",
  "posts-restored": "community",
  "reactivated-combined-offer": "community",
  "reactivated-combined-search": "community",
  "renewal-confirmation-required": "disclosure-review",
  "renewal-recovered": "disclosure-review",
} as const satisfies Record<EmailScenario, "community" | "contract" | "declaration" | "disclosure-review">;

export function recordedEmailLanguage(locale?: string | null): EmailLanguage {
  return locale === "de" ? "de" : "en";
}
