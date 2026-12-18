import { membershipNoticeCopy, type MembershipNotice, type NoticeDetails } from "../telegram-membership-copy";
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


/** Email adds context from the recorded transition without changing approved Telegram copy. */
export function publishingEmailBody(kind: MembershipNotice, de: boolean, details: NoticeDetails = {}, delayedRestoration = false) {
  const count = details.count ?? 0;
  if (kind === "restored" && delayedRestoration) {
    return de
      ? `${count === 1 ? "Einer deiner Beiträge ist" : `${count} deiner Beiträge sind`} wieder online.`
      : (count === 1 ? "One of your posts is back online." : `${count} of your posts are back online.`);
  }
  const { body } = membershipNoticeCopy(kind, de, details);
  if (kind === "hidden") {
    return count > 1 && !de ? `${body} Your verified community access continues.` : body;
  }
  if (kind === "ending" || kind === "graceReminder") {
    const affected = de ? `Betroffene Beiträge: ${count}.` : `Affected posts: ${count}.`;
    return `${body}\n\n${affected}`;
  }
  return body;
}
