import "server-only";
import { cache } from "react";
import { getSql } from "@/db";
import { applicationReviewCase } from "./hq-application-review";
import { disputedStayCount, unseenNoCount } from "./home-sharing-experiences";
import { pendingIdChecks } from "./id-check";
import { pendingJoinRequests } from "./members";
import { claimsForTeam } from "./stay-claims";
import { openSupportCounts } from "./stay-feedback";

/**
 * A group post Telegram never confirmed, or refused. Only while the home or search is still online:
 * nobody has to chase a post for a home that is gone.
 */
export const telegramPostNeedsUs = (post = "telegram_posts") => `(${post}.state IN ('failed', 'unknown') AND (
  EXISTS (SELECT 1 FROM listings l WHERE l.status = 'published' AND 'offer:' || l.id = substring(${post}.post_key from '^offer:[0-9]+'))
  OR EXISTS (SELECT 1 FROM housing_requests r WHERE r.status = 'open' AND 'search:' || r.id = substring(${post}.post_key from '^search:[0-9]+'))
  OR ${post}.post_key !~ '^(offer|search):[0-9]+'))`;

export type HqWork = Record<"applications" | "idPhotos" | "support" | "reports" | "feedback" | "stays"
  | "claims" | "disputed" | "no" | "withdrawals" | "contacts" | "payments" | "telegram", number>;

/** Everything waiting for the team. The menu and the overview both count from here, so they always agree. */
export const hqOpenWork = cache(async (owner: boolean, readsConcerns: boolean): Promise<HqWork> => {
  const [requests, idChecks, support, claims, disputed, no, [rest]] = await Promise.all([
    pendingJoinRequests(),
    pendingIdChecks(),
    owner ? openSupportCounts() : { support: 0, reports: 0, feedback: 0, stays: 0 },
    owner ? claimsForTeam() : [],
    owner ? disputedStayCount() : 0,
    owner ? unseenNoCount() : 0,
    owner ? getSql()<Pick<HqWork, "withdrawals" | "contacts" | "payments" | "telegram">[]>`SELECT
      (SELECT count(*)::int FROM membership_declarations WHERE kind='withdraw' AND reviewed_at IS NULL) AS withdrawals,
      (SELECT count(*)::int FROM membership_support_contacts WHERE contacted_at IS NULL) AS contacts,
      (SELECT count(*)::int FROM membership_billing WHERE failed_invoice_id IS NOT NULL) AS payments,
      (SELECT count(*)::int FROM telegram_posts WHERE ${getSql().unsafe(telegramPostNeedsUs())}) AS telegram`
      : [{ withdrawals: 0, contacts: 0, payments: 0, telegram: 0 }],
  ]);
  const checking = new Set(idChecks.map(check => check.id));
  return {
    applications: requests.filter(({ person }) =>
      applicationReviewCase(person, { community: true, manualCheck: checking.has(person.id) }).nextStep.kind === "ready").length,
    idPhotos: idChecks.length,
    ...support, stays: readsConcerns ? support.stays : 0,
    claims: claims.length, disputed, no, ...rest,
  };
});
