import type { MembershipNotice } from "../telegram-membership-copy";
import type { EmailScenario } from "./render";

const publishingScenarios: Partial<Record<MembershipNotice, EmailScenario>> = {
  ending: "membership-ending",
  ended: "membership-ended-posts",
  graceReminder: "posts-grace",
  hidden: "posts-paused",
  reactivated: "membership-reactivated",
  restored: "posts-restored",
  combinedOffer: "reactivated-combined-offer",
  combinedSearch: "reactivated-combined-search",
};

export function publishingEmailScenario(kind: MembershipNotice) {
  return publishingScenarios[kind];
}
