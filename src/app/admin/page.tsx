import { removalOverview, removedMatches, type RemovedMatch } from "@/lib/member-removal";
import { identityCodeOwners } from "@/lib/identity-code";
import { profilePrompts } from "@/lib/profile-prompts";
import { reportEmailKey, supportNotificationBlocker } from "@/lib/support-notifications";
import { emailDispatchStatus, type EmailDispatchState } from "@/lib/email-dispatch-status";
import { HqIdentitySandboxActivity, HqIdentitySandboxSummary } from "@/components/hq-identity-sandbox";
import { identityMethodLabel, identityProviderSwitches, identitySandboxOverview, identitySandboxProviderLabels, identitySandboxStats, manualIdentityRequests } from "@/lib/identity-sandbox-overview";
import { identitySandboxTester, sandboxIdentityPrimary } from "@/lib/identity-sandbox-routing";
import { stripeIdentitySandboxConfig } from "@/lib/stripe-identity-sandbox";
import { awaitsHumanReview, identityChecksMode } from "@/lib/hosted-identity-policy";
import { HqSupportControls } from "@/components/hq-support-controls";
import { supportTopics } from "@/lib/support-topics";
import { diditConfig, diditProvider } from "@/lib/didit-sandbox";
import { hostedIdentityStatus } from "@/lib/identity-check-status";
import { currentHostedIdentityAttempt, currentIdentityProviderStatuses } from "@/lib/identity-provider";
import { generalInterfaceLanguage } from "@/lib/interface-language";
import { reportCategories, reportCategoryLabel } from "@/lib/report-categories";
import { MembershipTabs } from "@/components/hq-membership-tabs";
import { HqMemberActions, type MemberChoice } from "@/components/hq-member-actions";
import { canRetainSafetyReason, isSafetyReason, safetyMatchingKey, safetyReasons } from "@/lib/hq-safety-policy";
import { listHqSafetyFlags, matchHqSafetyFlags } from "@/lib/hq-member-safety";
import { approvedMemberActivationStatus, applicationReviewCase, applicationReviewTiming, diditReviewNeeded, identityStatusExplanation, providerApprovalPending } from "@/lib/hq-application-review";
import { accountEmailNeeded, onboardingReady } from "@/lib/onboarding-progress";
import { WithdrawalReview } from "@/components/withdrawal-review";
import { contribution, membershipPaymentsEnabled } from "@/lib/membership-contract";
import Link from "next/link";
import { and, desc, eq, isNull, ne, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { hqPageAdmin, hqCanReadConcerns, hqCanReadIdentity, hqCanWrite, recordHqAudit } from "@/lib/hq-session";
import { getDb, getSql } from "@/db";
import { billingEmailDispatches, reports, reviews, listings, housingRequests, users, membershipDeclarations, supportRequests } from "@/db/schema";
import { allMembers, pendingJoinRequests } from "@/lib/members";
import { AdminActions, HqActions } from "@/components/admin-actions";
import { ReviewReport } from "@/components/hq-review-report";
import { ConcernActions } from "@/components/concern-actions";
import { HOLD_MAX_DAYS } from "@/lib/concern-policy";
import { identityLimitsReached } from "@/lib/identity-check-limits";
import { aiFillLimitReached } from "@/lib/publishing-extraction-limit";
import { recentReturnedPayments } from "@/lib/membership-returned-payment";
import { hqOpenWork } from "@/lib/hq-work";
import { feedbackForAdmin, MOOD_LABEL, openSupportCounts } from "@/lib/stay-feedback";
import { formatDay, formatRange, fromDayNumber, toDayNumber, todayInBerlin } from "@/lib/dates";
import { JoinReviewActions, IdIdentityForm, IdReviewActions, HqIdPhotos, UnavailableApplicationApproval } from "@/components/join-review-actions";
import { overdueIdentityCleanupCount, pendingIdChecks } from "@/lib/id-check";
import { applicationQuestions, isApplicationQuestion, referralOptions, type ApplicationProfile } from "@/lib/application-profile";
import { normaliseApplicationSocialLink, socialLabel } from "@/lib/social-link";
import { telegramUrl } from "@/lib/contact";
import { AvatarZoom } from "@/components/avatar-zoom";

import { hqActionLabel, hqReasonLabel, hqStatusLabel } from "@/lib/hq-labels";
import { activePostCounts } from "@/lib/hq-insights";
import { HqLegacySection } from "@/components/hq-legacy-section";

export const dynamic = "force-dynamic";
export const metadata = { title: "Admin · SimbaCasa", robots: { index: false, follow: false } };

const host = alias(users, "host");
const hostInviter = alias(users, "host_inviter");

const date = (d: Date | null) => (d ? new Date(d).toLocaleDateString("en-GB", { timeZone: "Europe/Berlin" }) : "");
const dateTime = (d: Date) => new Date(d).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Berlin" });
const who = (u: { name: string | null; telegramHandle: string | null }) =>
  [u.name, u.telegramHandle].filter(Boolean).join(" · ") || "a member";

const euros = (cents: number | string) => new Intl.NumberFormat("en-GB", { style: "currency", currency: "EUR" }).format(Number(cents) / 100);

function hqMemberUrl(id: string) {
  return `/admin?${new URLSearchParams({ view: "members", member: id })}#member-detail`;
}

function memberStatusLabel(person: Parameters<typeof onboardingReady>[0] & { joinRequestedAt: Date | null }) {
  if (person.isBanned) return "Suspended";
  if (onboardingReady(person)) return "Active";
  if (person.memberStatus === "member") return approvedMemberActivationStatus(person) ?? "Awaiting activation";
  if (person.memberStatus === "rejected") return "Rejected";
  return person.joinRequestedAt ? "Application submitted" : "Hasn’t applied yet";
}

function InboxNotification({ dispatch, notifiedAt }: {
  dispatch: { state: EmailDispatchState; attemptedAt: Date; retryAt: Date | null } | null;
  notifiedAt: Date | null;
}) {
  const { label, detail } = emailDispatchStatus(notifiedAt ? { state: "accepted", attemptedAt: notifiedAt } : dispatch);
  const retry = notifiedAt ? null : dispatch?.retryAt;
  return <p className="mt-1 text-xs text-ink-muted">
    <strong>Inbox notification · {label}</strong> {detail}
    {retry && <> Next attempt {dateTime(retry)}.</>}
  </p>;
}

const removedMatchTitle: Record<RemovedMatch["match"], string> = {
  id: "Same name and birth date on the ID as a member we removed on",
  "birth-date": "Same birth date and part of the name on the ID as a member we removed on",
  name: "Same name as a member we removed on",
};

export default async function AdminPage({ searchParams }: { searchParams: Promise<{ view?: string; q?: string; application?: string; member?: string; reportCategory?: string; offer?: string; search?: string; supportTab?: string; memberStatus?: string; lang?: string }> }) {
  const admin = await hqPageAdmin();
  const owner = admin.role === "owner";
  const readsConcerns = hqCanReadConcerns(admin);
  const notificationBlocker = owner ? supportNotificationBlocker() : undefined;
  const canWrite = hqCanWrite(admin);
  const canDoRoutineWork = canWrite;
  const canReadIdentity = hqCanReadIdentity(admin);
  const { view, q, application, member, reportCategory, memberStatus, supportTab, offer, search } = await searchParams;
  const reportLocale = generalInterfaceLanguage();
  const deReports = reportLocale === "de";
  const category = reportCategories.find(value => value === reportCategory);
  const query = q?.trim().toLowerCase().slice(0, 100) ?? "";

  const postReportFilter = offer && /^\d{1,9}$/.test(offer) ? { kind: "offer", id: offer }
    : search && /^\d{1,9}$/.test(search) ? { kind: "search", id: search }
    : null;
  const tab = supportTab === "support" || supportTab === "feedback" || (supportTab === "stays" && readsConcerns) ? supportTab : "reports";
  const area = view === "applications" || view === "verification" ? view
    : owner && (view === "reports" || view === "members" || view === "declarations") ? view
    : "overview";
  const reviewing = area === "applications" || area === "verification";
  const needsApplicationData = reviewing || area === "overview";
  const showReports = owner && area === "reports";
  const showMembers = owner && area === "members";
  const showDeclarations = owner && area === "declarations";
  const contacts = showReports && (tab === "support" || tab === "feedback") ? await getDb().select({
    request: supportRequests, sender: users.name,
    dispatch: { state: billingEmailDispatches.state, attemptedAt: billingEmailDispatches.attemptedAt, retryAt: billingEmailDispatches.retryAt },
  }).from(supportRequests).leftJoin(users, eq(users.id, supportRequests.accountId))
    .leftJoin(billingEmailDispatches, eq(billingEmailDispatches.key, sql`'support:contact:' || ${supportRequests.id}::text`))
    .where(tab === "feedback" ? eq(supportRequests.topic, "feedback") : ne(supportRequests.topic, "feedback"))
    .orderBy(desc(supportRequests.createdAt)).limit(100) : [];

  const [requests, idChecks, members, matchingMembers, rows, feedback, overdueIdentityCleanup] = await Promise.all([
    needsApplicationData ? pendingJoinRequests() : [],
    needsApplicationData ? pendingIdChecks() : [],
    needsApplicationData || showMembers ? allMembers(true, { include: member }) : [],
    showMembers && query ? allMembers(true, { search: query }) : null,
    showReports && tab === "reports" ? getDb()
      .select({
        report: reports,
        dispatch: { state: billingEmailDispatches.state, attemptedAt: billingEmailDispatches.attemptedAt, retryAt: billingEmailDispatches.retryAt },
        listing: { id: listings.id, title: listings.title, status: listings.status, hostId: listings.hostId },
        search: { id: housingRequests.id, city: housingRequests.city, status: housingRequests.status },
        review: { arrangementId: reviews.arrangementId, authorId: reviews.authorId, body: reviews.body, reply: reviews.reply, recommendation: reviews.recommendation, hiddenAt: reviews.hiddenAt },
        reporter: { name: users.name, telegramHandle: users.telegramHandle, email: users.accountEmail },
        host: { id: host.id, name: host.name, telegramHandle: host.telegramHandle, isBanned: host.isBanned },
        hostInviter: { name: hostInviter.name, telegramHandle: hostInviter.telegramHandle },
      })
      .from(reports)
      .leftJoin(billingEmailDispatches, eq(billingEmailDispatches.key, reportEmailKey))
      .leftJoin(listings, eq(reports.listingId, listings.id))
      .leftJoin(housingRequests, eq(reports.requestId, housingRequests.id))
      .leftJoin(reviews, eq(reports.reviewId, reviews.id))
      .leftJoin(users, eq(reports.reporterId, users.id)) // null: reporter deleted their account
      .leftJoin(host, eq(sql`coalesce(${reports.reportedMemberId}, ${listings.hostId}, ${housingRequests.seekerId})`, host.id))
      .leftJoin(hostInviter, eq(host.invitedById, hostInviter.id))
      .where(and(
        category ? eq(reports.category, category) : reportCategory === "legacy" ? isNull(reports.category) : undefined,
        postReportFilter ? eq(postReportFilter.kind === "offer" ? reports.listingId : reports.requestId, Number(postReportFilter.id)) : undefined,
      ))
      .orderBy(sql`case when ${reports.status} = 'open' then 0 else 1 end`, desc(reports.createdAt))
      .limit(100) : Promise.resolve([]),
    showReports && tab === "stays" ? feedbackForAdmin() : Promise.resolve([]),
    owner && area === "overview" ? overdueIdentityCleanupCount() : 0,
  ]);
  const [metrics] = owner && area === "overview" ? await getSql()`
    SELECT
      (SELECT count(*)::int FROM users WHERE member_status='member' AND NOT is_banned) AS approved,
      (SELECT count(*)::int FROM users WHERE member_status='member' AND id_check_status='verified' AND NOT is_banned
        AND (NOT community_activation_required OR community_activated_at IS NOT NULL)) AS verified,
      (SELECT count(*)::int FROM users WHERE member_status='member' AND NOT is_banned
        AND community_activation_required AND community_activated_at IS NULL) AS awaiting_joining,
      (SELECT count(*)::int FROM users WHERE member_status='member' AND NOT is_banned AND
        onboarding_completed_at >= date_trunc('month', now() AT TIME ZONE 'Europe/Berlin') AT TIME ZONE 'Europe/Berlin') AS joined,
      (SELECT count(*)::int FROM users WHERE member_status='member' AND NOT is_banned AND invited_by_id IS NOT NULL) AS invited,
      (SELECT count(*)::int FROM membership_billing WHERE status='active' AND subscription_id IS NOT NULL) AS paid,
      (SELECT coalesce(sum(contribution_cents),0) FROM membership_billing WHERE status='active' AND billing_interval='month' AND subscription_id IS NOT NULL) AS gross,
      (SELECT coalesce(sum(contribution_cents),0) FROM membership_billing WHERE status='active' AND billing_interval='year' AND subscription_id IS NOT NULL) AS annual_gross
  ` : [];
  const [activeOffers, activeSearches] = owner && area === "overview" ? await activePostCounts() : [0, 0];
  const funnel = owner && area === "overview" ? await getSql()<{ metric: string; total: number }[]>`
    WITH report_period AS (SELECT now() - interval '30 days' AS cutoff)
    SELECT 'Applications submitted' AS metric, count(*)::int AS total FROM users, report_period WHERE join_requested_at >= cutoff
    UNION ALL SELECT 'Identity checks verified', count(*)::int FROM users, report_period WHERE id_check_status = 'verified' AND id_checked_at >= cutoff
    UNION ALL SELECT 'Applications approved', count(*)::int FROM users, report_period WHERE community_approved_at >= cutoff
    UNION ALL SELECT 'Joining payments recorded', count(*)::int FROM community_joining_payments, report_period WHERE paid_at >= cutoff
    UNION ALL SELECT 'Launch waivers activated', count(*)::int FROM users, report_period WHERE community_activated_at >= cutoff AND community_launch_waived_at IS NOT NULL
    UNION ALL SELECT 'Verified profiles activated', count(*)::int FROM users, report_period WHERE community_activated_at >= cutoff
    UNION ALL SELECT 'Paid memberships started', count(*)::int FROM membership_billing, report_period WHERE starts_at >= cutoff
    UNION ALL SELECT 'Renewal invoices with a payment failure', count(DISTINCT details->>'invoiceId')::int FROM membership_billing_events, report_period
      WHERE kind = 'invoice.payment_failed' AND created_at >= cutoff
    UNION ALL SELECT 'Posts currently hidden after expiry',
      ((SELECT count(*) FROM listings WHERE status='paused' AND paused_reason='membership_expiry') +
       (SELECT count(*) FROM housing_requests WHERE status='paused' AND paused_reason='membership_expiry'))::int
  ` : [];
  const withdrawalReviewsEnabled = membershipPaymentsEnabled();
  const declarations = showDeclarations ? await getDb().select().from(membershipDeclarations)
    .orderBy(sql`case when ${membershipDeclarations.kind} = 'withdraw' and ${membershipDeclarations.reviewedAt} is null then 0 else 1 end`, desc(membershipDeclarations.submittedAt)).limit(50) : [];
  const openSupport = owner && showReports ? await openSupportCounts() : null;
  const work = area === "overview" ? await hqOpenWork(owner, readsConcerns) : null;
  const returnedPayments = owner && area === "overview" ? await recentReturnedPayments() : [];
  const identityLimits = canReadIdentity && area === "overview" ? await identityLimitsReached() : [];
  const aiFillLimit = owner && area === "overview" ? await aiFillLimitReached() : null;
  const today = todayInBerlin();
  const openFlags = feedback.filter((f) => f.flagOpen || f.hold?.due).length;

  const open = rows.filter((r) => r.report.status === "open");
  const closed = rows.filter((r) => r.report.status !== "open");

  const selectedMember = showMembers && member ? members.find(({ person }) => person.id === member) : null;
  const memberDetails = selectedMember ? await Promise.all([
    getSql()`SELECT id,title,status FROM listings WHERE host_id=${selectedMember.person.id} ORDER BY created_at DESC LIMIT 50`,
    getSql()`SELECT id,city,status FROM housing_requests WHERE seeker_id=${selectedMember.person.id} ORDER BY created_at DESC LIMIT 50`,
    getSql()`SELECT listing_title, starts_on, ends_on, cancelled_at IS NOT NULL AS cancelled, denied FROM stays WHERE host_id=${selectedMember.person.id} OR guest_id=${selectedMember.person.id} ORDER BY created_at DESC LIMIT 50`,
    getSql()`SELECT action,reason,created_at FROM hq_audit WHERE target=${selectedMember.person.id} ORDER BY id DESC LIMIT 50`,
    getDb().select({ application: users.applicationProfile }).from(users).where(eq(users.id, selectedMember.person.id)).limit(1),
    getDb().select({
      id: users.id, name: users.name, telegramHandle: users.telegramHandle, memberStatus: users.memberStatus,
      isBanned: users.isBanned, idCheckStatus: users.idCheckStatus, joinRequestedAt: users.joinRequestedAt,
      onboardingProfileAt: users.onboardingProfileAt, houseRulesAcceptedAt: users.houseRulesAcceptedAt,
      onboardingCompletedAt: users.onboardingCompletedAt, communityActivatedAt: users.communityActivatedAt,
      communityActivationRequired: users.communityActivationRequired, communityEntrySource: users.communityEntrySource,
      accountEmailRequired: users.accountEmailRequired, accountEmailVerifiedAt: users.accountEmailVerifiedAt,
    }).from(users).where(and(eq(users.invitedById, selectedMember.person.id),
      sql`not exists (select 1 from hq_accounts a where a.user_id = ${users.id})`))
      .orderBy(desc(users.createdAt), users.id),
    getSql()`SELECT r.id,r.status,r.created_at,r.category,r.request_id IS NOT NULL AS is_search FROM reports r
      LEFT JOIN listings l ON l.id=r.listing_id LEFT JOIN housing_requests s ON s.id=r.request_id
      WHERE coalesce(r.reported_member_id,l.host_id,s.seeker_id)=${selectedMember.person.id} ORDER BY r.created_at DESC LIMIT 50`,
  ]) : null;

  const manualRequests = canReadIdentity && (area === "overview" || area === "verification") ? await manualIdentityRequests() : [];
  const showSandboxIdentity = needsApplicationData && canReadIdentity && Boolean(identityChecksMode());
  const identityOverview = showSandboxIdentity ? await identitySandboxOverview(members.map(({ person }) => person.id)) : null;
  const [identityStats, identityPrimary] = area === "verification" && showSandboxIdentity
    ? await Promise.all([identitySandboxStats(), sandboxIdentityPrimary()]) : [[], "didit-sandbox"];
  const identitySwitches = reviewing && showSandboxIdentity ? await identityProviderSwitches() : [];
  const switched = new Set(identitySwitches.map(person => person.id));
  const stripeSettings = stripeIdentitySandboxConfig();
  const checks = new Map(idChecks.map(check => [check.id, check]));
  const requested = new Set(requests.map(({ person }) => person.id));
  const pending = new Map(requests.map(row => [row.person.id, row]));
  for (const { person, inviter } of members) {
    const check = checks.get(person.id);
    const hosted = identityOverview?.history.has(person.id) || identityOverview?.requests.has(person.id);
    if ((check || hosted) && !pending.has(person.id)) {
      pending.set(person.id, { person: { ...person, applicationProfile: check?.applicationProfile ?? null }, inviter });
    }
  }
  const queue = [...pending.values()].map(({ person, inviter }) => {
    const idCheck = checks.get(person.id);
    const community = requested.has(person.id);
    return { person, inviter, idCheck, community, submitted: person.joinRequestedAt ?? idCheck?.idSubmittedAt ?? null };
  }).sort((a, b) => (a.submitted ?? a.person.createdAt).getTime() - (b.submitted ?? b.person.createdAt).getTime());

  const sandboxTesters = diditConfig()?.testers;
  const providerStatuses = canReadIdentity
    ? await currentIdentityProviderStatuses(queue.map(entry => entry.person.id))
    : new Map();
  const focusedApplicant = reviewing && canReadIdentity && member ? queue.find(({ person }) => person.id === member) : undefined;
  const focusedAttempt = focusedApplicant ? await currentHostedIdentityAttempt(focusedApplicant.person.id) : null;
  const liveStatus = focusedAttempt ? await hostedIdentityStatus(focusedAttempt) : null;
  const providerCheckedAt = liveStatus ? new Date() : null;
  const now = new Date();
  const reviewQueue = queue.map(entry => {
    const attempt = identityOverview?.history.get(entry.person.id)?.find(row => !row.supersededAt);
    const review = applicationReviewCase(entry.person, {
      community: entry.community,
      manualCheck: Boolean(entry.idCheck),
      attempt: providerStatuses.get(entry.person.id),
      diditReview: attempt?.provider === diditProvider && awaitsHumanReview({ ...attempt, evidenceCleanupQueuedAt: attempt.queued }),
    });
    const timing = applicationReviewTiming(entry.person, review, entry.idCheck?.idSubmittedAt, attempt, now);
    return { ...entry, review, timing, attempt };
  });
  const readyCases = reviewQueue.filter(entry => entry.review.nextStep.kind === "ready");
  const syncCases = reviewQueue.filter(entry => entry.review.identity === providerApprovalPending);
  const manualCases = reviewQueue.filter(entry => entry.idCheck);
  const filteredQueue = application === "sync" ? syncCases
    : application === "manual" ? manualCases
    : application === "ready" ? readyCases
    : reviewQueue.filter(({ person, community, idCheck }) => area === "applications" ? community
      : Boolean(idCheck || identityOverview?.history.has(person.id) || identityOverview?.requests.has(person.id)))
      // Finished ID checks only show when someone looks for them.
      .filter(({ review }) => area === "applications" || application === "all" || query || review.nextStep.kind !== "closed");
  const visibleQueue = filteredQueue.filter(({ person }) => who(person).toLowerCase().includes(query));
  const selectedCase = member ? reviewQueue.find(({ person }) => person.id === member) : undefined;
  if (selectedCase && !visibleQueue.includes(selectedCase)) visibleQueue.push(selectedCase);
  if (area === "applications") {
    visibleQueue.sort((a, b) => {
      const aReady = a.review.nextStep.kind === "ready";
      const bReady = b.review.nextStep.kind === "ready";
      if (aReady !== bReady) return Number(bReady) - Number(aReady);
      if (!aReady) return 0;
      const aSince = a.timing?.since.getTime() ?? Infinity;
      const bSince = b.timing?.since.getTime() ?? Infinity;
      return aSince === bSince ? 0 : aSince - bSince;
    });
  }
  const [flags, matches, removals, lookalikes, coded] = await Promise.all([
    showMembers ? listHqSafetyFlags() : [],
    reviewing ? matchHqSafetyFlags(visibleQueue.filter(entry => entry.community).map(entry => entry.person.id)) : [],
    showMembers ? removalOverview() : { removed: new Set<string>(), refunds: new Map<string, number>() },
    removedMatches(reviewing ? visibleQueue.map(entry => entry.person.id) : []),
    reviewing ? identityCodeOwners(visibleQueue.map(entry => entry.person.id)) : new Set<string>(),
  ]);
  if (matches.length || lookalikes.size) await recordHqAudit(admin.id, "safety-matches-reviewed");
  if (showMembers && (memberStatus === "flagged" || memberStatus === "deleted")) await recordHqAudit(admin.id, "safety-register-reviewed");
  const flagsByMember = new Map(flags.map(flag => [flag.memberId, flag]));
  const matchesByApplicant = new Map<string, typeof matches>();
  for (const match of matches) matchesByApplicant.set(match.applicantId, [...(matchesByApplicant.get(match.applicantId) ?? []), match]);
  const canRetain = Boolean(safetyMatchingKey());
  const retentionReasons = Object.fromEntries(Object.entries(safetyReasons)
    .filter(([key]) => isSafetyReason(key) && canRetainSafetyReason(key)));
  const ownerCanWrite = canWrite && admin.role === "owner";

  // The overview, most urgent first. Zeros only appear in the one line below the list.
  const diditCases = reviewQueue.filter(entry => entry.review.identity === diditReviewNeeded);
  const tasks: { count: number; title: string; short: string; href: string; detail?: string }[] = work ? [
    ...(readsConcerns ? [{ count: work.stays, title: "Concerns about a stay", short: "concerns about a stay", detail: "A member said something wasn’t right.", href: "/admin?view=reports&supportTab=stays" }] : []),
    ...(owner ? [
      { count: work.reports, title: "Reports to look at", short: "reports", detail: "About a post, a review or a member.", href: "/admin?view=reports" },
      { count: work.support, title: "Messages to our team", short: "messages", detail: "Someone wrote to us and nobody has picked it up yet.", href: "/admin?view=reports&supportTab=support" },
    ] : []),
    { count: work.applications, title: "Applications to decide", short: "applications", detail: "ID checked and form complete. They only wait for our decision.", href: "/admin?view=applications&application=ready" },
    { count: work.idPhotos, title: "ID photos to compare", short: "ID photos", detail: "Photos are deleted if nobody looks at them within seven days.", href: "/admin?view=verification&application=manual" },
    ...(canReadIdentity ? [
      { count: diditCases.length, title: "ID checks to decide in Didit", short: "checks in Didit", detail: "Didit wasn’t sure and asks us.", href: "/admin?view=verification" },
      { count: syncCases.length, title: "Passed ID checks not updated yet", short: "ID updates", detail: "The provider said yes, SimbaCasa doesn’t know yet. It checks again once a day.", href: "/admin?view=verification&application=sync" },
    ] : []),
    ...(owner ? [
      { count: work.withdrawals, title: "Withdrawals to review", short: "withdrawals", detail: "Someone withdrew from their membership and may get money back.", href: "/admin?view=declarations" },
      { count: work.contacts, title: "Members who want to talk about their membership", short: "membership questions", detail: "They asked us to get in touch privately.", href: "/admin/membership#membership-support-queue" },
      { count: work.payments, title: "Failed payments", short: "failed payments", detail: "A renewal couldn’t be charged.", href: "/admin/membership?tab=failed" },
      { count: work.claims, title: "Stays a host didn’t confirm", short: "unconfirmed stays", detail: "A guest asked us to look at it.", href: "/admin/operations?tab=connections" },
      { count: work.disputed, title: "Stays the two members disagree on", short: "disputed stays", detail: "One of them says it never took place.", href: "/admin/operations?tab=experiences&status=disputed" },
      { count: work.no, title: "“No” to sharing a home again", short: "“No” answers", detail: "A member wouldn’t share a home with the other person again.", href: "/admin/operations?tab=experiences&status=no" },
      { count: work.feedback, title: "Feedback to read", short: "feedback", detail: "Ideas and comments from the contact form.", href: "/admin?view=reports&supportTab=feedback" },
      { count: work.telegram, title: "Telegram posts to check", short: "Telegram posts", detail: "Telegram didn’t confirm that the post is in the group.", href: "/admin/operations?tab=telegram&status=attention" },
      { count: overdueIdentityCleanup, title: "ID photos that couldn’t be deleted", short: "photo deletion", detail: "Stuck for at least a day. Ezequiel can help.", href: "/admin/operations?tab=settings" },
    ] : []),
  ] : [];
  /** The page of the menu a task belongs to, in the same words. */
  const place = (href: string) => href.includes("view=reports") ? "Support & Reports" : href.includes("view=applications") ? "Applications"
    : href.includes("view=verification") ? "ID checks" : href.includes("view=declarations") || href.includes("/membership") ? "Memberships"
    : href.includes("tab=connections") ? "Stays" : href.includes("tab=experiences") ? "Public Stay Reviews"
    : href.includes("tab=telegram") ? "Telegram" : "Settings and log";
  const todo = tasks.filter(task => task.count > 0);
  const clear = tasks.filter(task => task.count === 0).map(task => task.short);
  const waitingForThem = work ? requests.filter(({ person }) => !checks.has(person.id)).length - work.applications : 0;
  const notes: { key: string; text: string; href?: string }[] = area === "overview" ? [
    ...returnedPayments.map(({ key, userId, name, cents, endedNow, activeAgain }) => ({
      key, href: `/admin/membership?${new URLSearchParams({ member: userId })}`,
      text: `${name ?? "A member"}’s bank took back their membership payment of ${contribution(cents, "en")}.${endedNow
        ? activeAgain ? " That membership ended. They have since started a new one." : " Their paid membership has ended and won’t renew." : " It was for an earlier period that had already ended, so nothing else changed."}`,
    })),
    ...identityLimits.map(({ provider, day, limit, today: stillToday }) => ({
      key: `limit-${provider}`, href: "/admin?view=verification#manual-id-checks",
      text: `All ${limit} ${provider === "all" ? "automatic ID checks" : "ID checks at Stripe"} for ${stillToday ? "today are" : `${formatDay(day)} were`} used up. ${
        provider === "stripe" ? `Checks with Didit ${stillToday ? "carry" : "carried"} on.`
          : stillToday ? "Until midnight, new applicants are asked to use our own check." : "New applicants were asked to use our own check."}`,
    })),
    ...(aiFillLimit !== null ? [{ key: "ai-fill",
      text: `All ${aiFillLimit.toLocaleString("en-GB")} texts Claude reads in a month are used up. Until next month, members fill in their posts by hand. The address check carries on.` }] : []),
    ...(manualRequests.length ? [{ key: "manual-id", href: "/admin?view=verification#manual-id-checks",
      text: `${manualRequests.length === 1 ? "One person wants" : `${manualRequests.length} people want`} our team to check their ID and still ${manualRequests.length === 1 ? "has" : "have"} to send photos.` }] : []),
    ...(waitingForThem > 0 ? [{ key: "waiting-applications", href: "/admin?view=applications",
      text: `${waitingForThem === 1 ? "One application isn’t" : `${waitingForThem} applications aren’t`} ready for a decision yet.` }] : []),
  ] : [];

  /** Everything HQ can do with one member. The list and the member's own page show the same button. */
  const memberActions = (person: (typeof members)[number]["person"]) => {
    const flag = flagsByMember.get(person.id);
    const choices: MemberChoice[] = [];
    if (canWrite && !person.isAdmin && !person.isBanned && person.memberStatus === "member") choices.push({
      action: person.invitationsDisabled ? "enable-invitations" : "disable-invitations",
      label: person.invitationsDisabled ? "Enable invitations" : "Disable invitations",
    });
    if (canWrite && !person.isAdmin && (person.isBanned || person.memberStatus === "member")) choices.push({
      action: person.isBanned ? "restore" : "suspend", label: removals.removed.has(person.id) ? "Let back in" : person.isBanned ? "Restore member" : "Suspend member",
    });
    if (canWrite && !person.isAdmin && person.memberStatus === "member" && !removals.removed.has(person.id)) {
      choices.push({ action: "remove", label: "Remove member" });
    }
    if (canWrite && !person.isAdmin) {
      choices.push({ action: "flag", label: flag ? "Correct safety flag" : "Flag member", categories: safetyReasons, category: flag?.reason, context: flag?.context });
      if (flag) choices.push({ action: "remove-flag", label: "Remove safety flag" });
      choices.push({ action: "delete", label: "Delete member" });
      if (canRetain) choices.push({ action: "delete-and-flag", label: "Delete and flag member", categories: retentionReasons });
    }
    return <HqMemberActions target={person.id} name={who(person)}
      choices={choices} impact={{ removed: removals.removed.has(person.id), offers: person.activeOffers, searches: person.activeSearches, billing: person.billingStatus, refundCents: removals.refunds.get(person.id) ?? 0 }} />;
  };
  const flagNote = (id: string) => {
    const flag = flagsByMember.get(id);
    return flag && <details className="text-sm">
      <summary className="cursor-pointer">Flagged · {safetyReasons[flag.reason]} · Until {date(flag.expiresAt)}</summary>
      <p className="break-words">Recorded {date(flag.createdAt)} by {flag.actorId}</p>
      {flag.context && <p className="whitespace-pre-wrap break-words">{flag.context}</p>}
    </details>;
  };
  const listedMembers = (matchingMembers ?? members).filter(({ person }) => !memberStatus || ({
    active: onboardingReady(person),
    awaiting: !person.isBanned && person.memberStatus === "member" && !onboardingReady(person),
    applying: !person.isBanned && person.memberStatus !== "member",
    suspended: person.isBanned || removals.removed.has(person.id), flagged: flagsByMember.has(person.id),
  })[memberStatus]);
  const memberStatusNow = (person: (typeof members)[number]["person"]) => removals.removed.has(person.id) ? "Removed"
    : !person.isBanned && approvedMemberActivationStatus(person) || memberStatusLabel(person);

  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <HqLegacySection />
      <h1 className="v6-h1 text-petrol">{{ overview: "HQ overview", applications: "Applications", verification: "ID checks",
        reports: "Support & Reports", members: "Members", declarations: "Memberships" }[area]}</h1>
      {area === "overview" && <>
      <h2 className="v6-h2 mt-6">{todo.length ? "Waiting for us" : "Nothing is waiting for us"}</h2>
      {todo.length > 0 && <ul className="mt-3 divide-y divide-line-strong border-y border-line-strong">
        {todo.map(({ count, title, detail, href }) => <li key={title}>
          <Link href={href} className="group flex min-h-14 items-center gap-4 py-3">
            <span className="min-w-9 shrink-0 bg-gold px-1.5 text-center font-retro text-2xl leading-8 text-petrol-deep">{count}</span>
            <span className="min-w-0 grow">
              <span className="block font-medium text-petrol group-hover:underline">{title}</span>
              {detail && <span className="block text-sm text-ink-muted">{detail}</span>}
            </span>
            <span className="hidden shrink-0 text-sm text-ink-muted sm:block">{place(href)}</span>
            <span aria-hidden="true" className="text-petrol">›</span>
          </Link>
        </li>)}
      </ul>}
      {todo.length > 0 && clear.length > 0 && <p className="mt-3 text-sm text-ink-muted">Nothing waiting: {clear.join(", ")}.</p>}

      {(notes.length > 0) && <>
        <h2 className="v6-h2 mt-8">Good to know</h2>
        <ul className="mt-3 divide-y divide-line-strong border-y border-line-strong">{notes.map(({ key, text, href }) =>
          <li key={key} className="py-3">{text}{href && <>{" "}<Link className="v6-link" href={href}>Have a look</Link></>}</li>)}</ul>
      </>}

      {metrics && <>
        <h2 className="v6-h2 mt-8">Our community</h2>
        <dl className="mt-3 grid grid-cols-2 gap-x-6 gap-y-5 border-t border-line-strong pt-4 sm:grid-cols-5">
          {[
            { label: "Active members", value: metrics.verified, href: "/admin?view=members&memberStatus=active", detail: `of ${metrics.approved} approved` },
            { label: "Joined this month", value: metrics.joined, detail: `${metrics.invited} ever by invitation` },
            { label: "Homes online", value: activeOffers, href: "/admin/operations?tab=offers&status=published" },
            { label: "Searches online", value: activeSearches, href: "/admin/operations?tab=searches&status=open" },
            { label: "Paid memberships", value: metrics.paid, href: "/admin/membership", detail: [
              Number(metrics.annual_gross) > 0 && `${euros(metrics.annual_gross)} a year`, Number(metrics.gross) > 0 && `${euros(metrics.gross)} a month`,
            ].filter(Boolean).join(" and ") },
          ].map(({ label, value, href, detail }) => <div key={label}>
            <dt className="text-sm">{label}</dt>
            <dd className="font-retro text-3xl leading-tight text-petrol">{href ? <Link href={href} className="hover:underline">{value}</Link> : value}</dd>
            {detail && <dd className="text-xs text-ink-muted">{detail}</dd>}
          </div>)}
        </dl>
      </>}

      {funnel.length > 0 && <details className="mt-6 border-y border-line-strong py-3">
        <summary className="cursor-pointer">What happened in the last 30 days</summary>
        <dl className="mt-3 grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">{funnel.map(({ metric, total }) =>
          <div key={metric} className="flex items-baseline justify-between gap-3"><dt>{metric}</dt><dd className="font-retro text-xl">{total}</dd></div>)}</dl>
      </details>}

      </>}

      {reviewing && <section id="applications">
        {area === "verification" && canReadIdentity && <section id="manual-id-checks" className={manualRequests.length ? "mt-4" : "sr-only"}>
          <h2 className="v6-h2 text-petrol">Members asking us to check their ID</h2>
          <p className="text-sm text-ink-muted">{manualRequests.length
            ? "These people asked for a manual check and haven’t sent their photos yet. Once they do, they move to the list below."
            : "Nobody is waiting for a manual ID check."}</p>
          {manualRequests.length > 0 && <ul className="my-3 divide-y divide-line-strong border-y border-line-strong">
            {manualRequests.map(person => <li key={person.id} className="py-3 text-sm">
              <Link className="v6-link" href={`/admin?view=${area}&member=${encodeURIComponent(person.id)}#application-${encodeURIComponent(person.id)}`}>{who(person)}</Link>
              <span className="block break-words text-ink-muted">{[person.email, `Requested ${date(person.requestedAt)}`].filter(Boolean).join(" · ")}</span>
            </li>)}
          </ul>}
        </section>}
        <h2 id="verification" className="sr-only">{area === "applications" ? "Open applications" : "ID checks"}</h2>
        <form className="my-3 flex flex-wrap items-end gap-2" action="/admin">
          <input type="hidden" name="view" value={area} />
          <label className="grow"><span className="label">Name or Telegram username</span><input name="q" className="field" defaultValue={q} maxLength={100} /></label>
          <label className="grow sm:w-60 sm:grow-0"><span className="label">Show</span><select name="application" defaultValue={application ?? ""} className="field">{area === "applications" ? <><option value="">All open applications</option><option value="ready">Ready for our decision</option></> : <><option value="">Not finished yet</option><option value="manual">Photos to compare</option><option value="sync">{providerApprovalPending}</option><option value="all">Finished ones too</option></>}</select></label>
          <button className="btn btn-secondary">Filter</button>
        </form>
        {visibleQueue.length === 0 && <p className="mt-4 text-ink-muted">{query || application ? "Nothing matches this search." : area === "applications" ? "No open applications." : "No open ID checks."}</p>}
        <div className={visibleQueue.length ? "mt-6 divide-y divide-line-strong border-y border-line-strong" : ""}>
          {visibleQueue.map(({ person, inviter, idCheck, community, review, timing, attempt, submitted }, index) => {
            const providerStatus = focusedApplicant?.person.id === person.id ? liveStatus : null;
            const displayReview = providerStatus ? applicationReviewCase(person, {
              community, manualCheck: Boolean(idCheck), attempt: providerStatuses.get(person.id), providerStatus,
            }) : review;
            const { identity, approvalBlocker, nextStep } = displayReview;
            const displayTiming = providerStatus ? applicationReviewTiming(person, displayReview, idCheck?.idSubmittedAt, attempt, now) : timing;
            const daysWaiting = displayTiming ? Math.floor((now.getTime() - displayTiming.since.getTime()) / 86400000) : 0;
            const currentProvider = attempt && identitySandboxProviderLabels[attempt.provider];
            const manualApproval = Boolean(idCheck?.memberStatus === "pending" && canReadIdentity && canWrite
              && (!person.applicationFollowupRequestedAt || person.applicationFollowupAnsweredAt));
            return (
            <article id={`application-${encodeURIComponent(person.id)}`} key={person.id} className="scroll-mt-6 py-6">
              <div className="flex items-start gap-3">
                <AvatarZoom name={person.name} image={person.image} size={44} />
                <div className="min-w-0">
                  <h3 className="v6-h2">{person.name ?? "No name"}</h3>
                  <p className="text-sm break-words">{person.telegramHandle ?? "No Telegram username"}</p>
                  {person.communityEntrySource === "telegram" && <p className="text-sm">{deReports ? "Zugang über die SimbaCasa-Telegram-Gruppe" : "Admission route: SimbaCasa Telegram group"}</p>}
                  {(inviter || person.communityEntrySource === "invitation") && <p className="text-sm">
                    {inviter ? <>{deReports ? "Eingeladen von " : "Invited by "}
                      {owner ? <Link href={hqMemberUrl(inviter.id)} className="v6-link">{who(inviter)}</Link> : who(inviter)}
                    </> : (deReports ? "Zugang über eine persönliche Einladung" : "Admission route: personal invitation")}
                  </p>}
                  {owner && <Link href={hqMemberUrl(person.id)} className="v6-link text-sm">View member record</Link>}
                </div>
              </div>
              <ApplicationDetails application={person.applicationProfile} de={deReports} />
              {person.bio && <p className="mt-2 whitespace-pre-wrap break-words text-sm">{person.bio}</p>}
              <section className="mt-4 border-t border-line pt-3">
                <p className="text-sm font-medium text-petrol">{nextStep.label}</p>
                <dl className="my-2 grid gap-2 text-sm sm:grid-cols-3">
                  <div><dt className="font-medium">Email confirmation</dt>
                    <dd>{person.accountEmailVerifiedAt ? "Confirmed" : accountEmailNeeded(person) ? "Required for activation" : "Unconfirmed"}</dd></div>
                  <div><dt className="font-medium">Identity verification</dt>
                    <dd>{identity}{identityMethodLabel(person)}</dd></div>
                  <div><dt className="font-medium">Community approval</dt>
                    <dd>{person.memberStatus === "member" ? "Approved" : person.memberStatus === "rejected" ? "Declined" : "Pending"}</dd></div>
                </dl>
                {submitted && <p className="text-sm">Submitted {date(submitted)}</p>}
                {displayTiming && <p className="text-sm">
                  {displayTiming.label} {date(displayTiming.since)} · {daysWaiting === 0 ? "Less than a day" : `${daysWaiting} ${daysWaiting === 1 ? "day" : "days"}`}
                </p>}
                <p className="text-sm">{person.houseRulesAcceptedAt ? `House Rules accepted ${date(person.houseRulesAcceptedAt)}` : "House Rules acceptance not recorded"}</p>
                {person.reviewedAt && <p className="text-sm">Community decision recorded {date(person.reviewedAt)}</p>}
              </section>
              {matchesByApplicant.has(person.id) && <div className="my-3 border border-petrol bg-paper p-3 text-sm">
                <p className="font-medium">Previous account flagged</p>
                <p>Manual review required</p>
                {owner && matchesByApplicant.get(person.id)?.map(match => <p key={match.flagId} className="mt-2">
                  {safetyReasons[match.reason]} · {date(match.retainedAt)} · Matched {[
                    match.telegram && "Telegram account", match.email && "verified email",
                  ].filter(Boolean).join(" and ")} · <Link href={`/admin?view=members&memberStatus=deleted#safety-flag-${match.flagId}`} className="v6-link">Review retained flag</Link>
                  {match.context && <span className="block whitespace-pre-wrap">{match.context}</span>}
                </p>)}
              </div>}
              {lookalikes.get(person.id)?.map(removal => <div key={removal.id} className="my-3 border border-petrol bg-paper p-3 text-sm">
                <p className="font-medium">{removedMatchTitle[removal.match]} {date(removal.at)}</p>
                <p>{removal.match === "id" ? "This is very likely the same person. Compare the two before you decide." : "It may be someone else. Compare the two before you decide."}</p>
                {owner && removal.reason && <p className="break-words">Reason: {removal.reason}</p>}
                {owner && <Link href={hqMemberUrl(removal.id)} className="v6-link">Open the removed member</Link>}
              </div>)}
              {person.idCheckStatus === "verified" && !coded.has(person.id) && <p className="my-3 text-sm">
                We couldn’t compare the name on this ID with members we removed.</p>}
              {currentProvider && person.idCheckStatus !== "verified" && <div className="text-sm">
                <Link prefetch={false} href={`/admin?view=${area}&member=${encodeURIComponent(person.id)}#application-${encodeURIComponent(person.id)}`}
                  className="v6-link inline-flex min-h-11 items-center">Check {currentProvider} status</Link>
                {providerStatus && providerCheckedAt && <p>Provider status checked {providerCheckedAt.toLocaleString("en-GB", { timeZone: "Europe/Berlin" })}</p>}
                {focusedApplicant?.person.id === person.id && !providerStatus && <p>{currentProvider} couldn’t tell us the current status.</p>}
              </div>}
              {!providerStatus && attempt?.providerObservedAt && <p className="text-sm">
                Provider update recorded {attempt.providerObservedAt.toLocaleString("en-GB", { timeZone: "Europe/Berlin" })}
              </p>}
              {identityOverview && <HqIdentitySandboxActivity userId={person.id} overview={identityOverview} switched={switched.has(person.id)}
                canReview={ownerCanWrite && identitySandboxTester(person.id)}
                stripeAllowed={!!stripeSettings?.startEnabled && stripeSettings.testers.has(person.id)} />}
              {sandboxTesters?.has(person.id) && identityOverview?.history.get(person.id)?.find(row => !row.supersededAt)?.provider === "didit-sandbox" && providerStatuses.has(person.id) && providerStatuses.get(person.id) !== "verified" && person.idCheckStatus !== "verified" && canReadIdentity && ownerCanWrite &&
                <form action="/api/admin/didit-sandbox/review" method="post" className="mt-2 flex flex-wrap items-end gap-2">
                  <input type="hidden" name="userId" value={person.id} />
                  <label>
                    <span className="label">Identity check note</span>
                    <select className="field" name="reason">
                      <option value="more-evidence-needed">Insufficient evidence</option>
                      <option value="technical-retry">Technical retry needed</option>
                    </select>
                  </label>
                  <button type="submit" className="btn btn-secondary">Record note</button>
                </form>}

              {idCheck && canReadIdentity && <HqIdPhotos documentUrl={idCheck.docUrl} selfieUrl={idCheck.selfieUrl} />}
              {person.applicationFollowupRequestedAt && <div className="mt-3 space-y-1 text-sm">
                <p className="font-medium">{person.applicationFollowupAnsweredAt ? "Additional information received" : "Waiting for additional information"}</p>
                <p className="whitespace-pre-wrap">{person.applicationFollowupQuestion}</p>
                {person.applicationFollowupAnswer && <p className="whitespace-pre-wrap">{person.applicationFollowupAnswer}</p>}
              </div>}
              <div className="mt-4 space-y-2 border-t border-line pt-3">
                {idCheck && canReadIdentity && canWrite && <IdIdentityForm key={String(coded.has(person.id))} userId={person.id} saved={coded.has(person.id)} />}
                {idCheck && canReadIdentity && canWrite && (!person.applicationFollowupRequestedAt || person.applicationFollowupAnsweredAt) && <IdReviewActions userId={person.id} isApplication={idCheck.memberStatus === "pending"} canApprove={coded.has(person.id)} />}
                {community && canWrite && <JoinReviewActions userId={person.id} manualApproval={manualApproval}
                  canRequestInfo={!person.applicationFollowupRequestedAt || Boolean(person.applicationFollowupAnsweredAt)}
                  approvalBlocker={approvalBlocker} />}
                {person.memberStatus === "pending" && !manualApproval && (!canWrite || !community) && <UnavailableApplicationApproval reason={
                  !canWrite ? "This HQ session has read-only access." :
                    identity === "Verified" ? "This application has not reached the community approval queue." :
                      identityStatusExplanation(identity)
                } />}
              </div>
              {visibleQueue[index + 1] && <a className="v6-link mt-2 inline-flex min-h-11 items-center" href={`#application-${encodeURIComponent(visibleQueue[index + 1].person.id)}`}>Next application ›</a>}
            </article>
          ); })}
        </div>
        {area === "verification" && showSandboxIdentity && <details className="mt-8 border-b border-line-strong pb-3">
          <summary className="cursor-pointer font-medium">How the ID check providers are doing</summary>
          <HqIdentitySandboxSummary stats={identityStats} primary={identityPrimary} switches={identitySwitches}
          canConfigure={ownerCanWrite && !!stripeSettings?.startEnabled && !!diditConfig()
            && process.env.IDENTITY_SANDBOX_ALLOW_STRIPE_PRIMARY === "true"} />
        </details>}
      </section>}

      {showReports && <>
      <div id="reports" />
      {notificationBlocker && <p className="mt-2 text-sm text-ink-muted">{notificationBlocker} New requests and reports can remain pending without a send attempt.</p>}
      <nav aria-label="Support & Reports" className="mt-2 flex flex-wrap gap-2">
        {([["support", "Support requests"], ["reports", "Reports"], ["feedback", "General feedback"], ["stays", "Private stay feedback"]] as const).filter(([key]) => key !== "stays" || readsConcerns).map(([key, label]) =>
          <Link key={key} href={`/admin?view=reports&supportTab=${key}`} aria-current={tab === key ? "page" : undefined}
            className={`btn ${tab === key ? "btn-primary" : "btn-secondary"}`}>{label}{openSupport && openSupport[key] > 0 ? ` (${openSupport[key]})` : ""}</Link>)}
      </nav>
      {(tab === "support" || tab === "feedback") && <div className="mt-6 divide-y divide-line-strong border-y border-line-strong">
        {!contacts.length && <p className="py-5 text-ink-muted">No entries yet.</p>}
        {contacts.map(({ request, sender, dispatch }) => <article key={request.id} className="py-5">
          <h3 className="v6-h3 text-petrol">{supportTopics[request.topic]}</h3>
          <p className="text-xs text-ink-muted break-all">Reference {request.id}</p>
          <p className="text-sm text-ink-muted">{date(request.createdAt)} · {sender ?? (request.accountId ? "Member" : "Visitor")}
            {request.context ? ` · ${request.context}` : ""}</p>
          <p className="mt-2 whitespace-pre-wrap break-words">{request.message}</p>
          <InboxNotification dispatch={dispatch} notifiedAt={request.notifiedAt} />
          <HqSupportControls kind="contact" id={request.id} status={request.status} notes={request.notes}
            email={request.replyEmail} canWrite={canWrite} />
        </article>)}
      </div>}
      {tab === "reports" && <>
      {postReportFilter && <div className="mt-4 flex flex-wrap gap-4 text-sm">
        <p>Reports for {postReportFilter.kind} #{postReportFilter.id}</p>
        <Link className="v6-link" href={`/admin/operations?${new URLSearchParams({
          tab: postReportFilter.kind === "offer" ? "offers" : "searches", [postReportFilter.kind]: postReportFilter.id,
        })}`}>Back to post</Link>
        <Link className="v6-link" href="/admin?view=reports">All reports</Link>
      </div>}
      <form method="get" action="/admin" className="mt-3 flex flex-wrap items-end gap-3">
        <input type="hidden" name="view" value="reports" />
        {postReportFilter && <input type="hidden" name={postReportFilter.kind} value={postReportFilter.id} />}
        <label>
          <span className="label">{deReports ? "Kategorie" : "Category"}</span>
          <select className="field" name="reportCategory" defaultValue={category ?? (reportCategory === "legacy" ? "legacy" : "")}>
            <option value="">{deReports ? "Alle Kategorien" : "All categories"}</option>
            {reportCategories.map(value => <option value={value} key={value}>{reportCategoryLabel(value, reportLocale)}</option>)}
            <option value="legacy">{deReports ? "Ohne Kategorie" : "Uncategorised"}</option>
          </select>
        </label>
        <button type="submit" className="btn btn-secondary">{deReports ? "Filtern" : "Filter"}</button>
      </form>
      {open.length ? <div className="mt-6 divide-y divide-line-strong border-y border-line-strong">
        {open.map(({ report, listing, search, review, reporter, host, hostInviter, dispatch }) => (
          <article key={report.id} className="py-5">
            {report.memberReport
              ? <h3 className="v6-h3 text-petrol">{report.reportedMemberId
                ? <Link className="hover:underline" href={`/admin?view=members&member=${encodeURIComponent(report.reportedMemberId)}#members`}>Member report</Link>
                : "Member report · deleted account"}</h3>
              : review ? <h3 className="v6-h3 text-petrol"><Link className="hover:underline" href={`/admin/operations?tab=experiences&arrangement=${review.arrangementId}`}>Report about a stay review</Link></h3>
              : !listing && !search ? <h3 className="v6-h3 text-petrol">Report about a deleted post or review</h3>
              : <h3 className="v6-h3 text-petrol"><Link href={listing ? `/admin/operations?tab=offers&offer=${listing.id}` : `/admin/operations?tab=searches&search=${search?.id}`}
                  className="hover:underline">
                  {listing?.title ?? `Home search in ${search?.city ?? ""}`}
                </Link></h3>}
            {host && <p className="mt-0.5 text-xs text-ink-soft">
              {host.isBanned && <strong>Already suspended. </strong>}{report.memberReport || review ? (deReports ? "Gemeldetes Mitglied:" : "Reported member:") : deReports ? "Veröffentlicht von" : "Posted by"} {who(host)}
              {hostInviter?.name || hostInviter?.telegramHandle ? ` · ${deReports ? "Eingeladen von" : "Invited by"} ${who(hostInviter)}` : ""}
            </p>}
            {report.category && <p className="mt-1 text-sm font-medium">{reportCategoryLabel(report.category, reportLocale, listing ? "offer" : "search")}</p>}
            {report.reason && <p className="mt-1 text-sm text-ink-soft whitespace-pre-wrap break-words">{report.reason}</p>}
            {review && <ReviewReport report={report} review={review} canDecide={canWrite} />}
            <p className="mt-1.5 text-xs text-ink-faint">
              {deReports ? "Gemeldet von" : "Reported by"} {reporter ? who(reporter) : (deReports ? "Gelöschtes Konto" : "Deleted account")} · {date(new Date(report.createdAt))}
            </p>
            <p className="text-xs text-ink-muted">Report #{report.id}</p>
            {report.notificationQueued && <InboxNotification dispatch={dispatch} notifiedAt={report.notifiedAt} />}
            <HqSupportControls kind="report" id={report.id} status={report.inProgress ? "in-progress" : "new"}
              notes={report.internalNotes} email={reporter?.email} canWrite={canWrite} />
            {canDoRoutineWork && (!review || (canWrite && host && !host.isBanned)) && <details className="mt-4">
              <summary className="cursor-pointer font-medium">Moderation actions</summary>
              <AdminActions decidedAbove={Boolean(review)} recentMfa={canWrite} reportId={report.id} listingId={listing?.id ?? search?.id} postKind={listing ? "offer" : "search"}
                hostId={host && !host.isBanned ? host.id : undefined} hidden={(listing?.status ?? search?.status) === "hidden"} />
            </details>}
          </article>
        ))}
      </div> : <p className="mt-6 text-ink-soft">{deReports ? "Keine offenen Meldungen." : "No open reports."}</p>}

      {closed.length > 0 && (
        <details className="mt-6" open={Boolean(postReportFilter)}>
          <summary className="text-sm text-ink-soft cursor-pointer">
            {closed.length} {deReports ? "bearbeitet" : "resolved"}
          </summary>
          <div className="mt-3 divide-y divide-line-strong border-y border-line-strong">
            {closed.map(({ report, listing, search, review, reporter, host, dispatch }) => (
              <article key={report.id} className="py-5">
                <h3 className="v6-h3 text-petrol">{listing?.title ?? search?.city ?? (report.memberReport ? "Member report" : review ? "Report about a stay review" : "Report about a deleted post or review")}</h3>
                <p className="text-sm text-ink-muted">{date(new Date(report.createdAt))} · {reporter ? who(reporter) : "Deleted account"}
                  {host ? ` · Reported member: ${who(host)}` : ""}</p>
                <p className="text-sm">{report.status === "dismissed" ? "Dismissed" : "Action recorded"}
                  {report.category && <> · {reportCategoryLabel(report.category, reportLocale, listing ? "offer" : "search")}</>}</p>
                <p className="whitespace-pre-wrap break-words">{report.reason}</p>
                {report.notificationQueued && <InboxNotification dispatch={dispatch} notifiedAt={report.notifiedAt} />}
                <HqSupportControls kind="report" id={report.id} status="resolved" notes={report.internalNotes}
                  email={reporter?.email} canWrite={canWrite} />
              </article>
            ))}
          </div>
        </details>
      )}

      </>}

      {tab === "stays" && <>
      <h2 id="stay-feedback" className="v6-h2 mt-12 scroll-mt-6">After stays</h2>
      <p className="mt-1 text-sm text-ink-soft">
        Private check-ins from both members. Each response is visible only to the team.
        {openFlags > 0 && <span className="font-medium text-petrol"> {openFlags} to look at.</span>}
      </p>
      {feedback.length === 0 ? (
        <p className="mt-6 text-ink-soft">No answers yet.</p>
      ) : (
        <div className="mt-6 divide-y divide-line-strong border-y border-line-strong">
          {feedback.map((f) => (
            <article key={f.id} id={`feedback-${f.id}`} className="scroll-mt-6 py-5">
              <h3 className="v6-h3 flex flex-wrap items-center gap-x-3 text-petrol">
                {MOOD_LABEL[f.mood]}
                {(f.flagOpen || f.hold?.due) && <span className="bg-gold px-1.5 font-retro text-lg leading-tight text-petrol-deep">To look at</span>}
              </h3>
              <p className="mt-1 text-sm">
                {f.author
                  ? <Link href={hqMemberUrl(f.author.id)} className="font-medium hover:underline">{f.author.name ?? "A member"}</Link>
                  : <span className="text-ink-soft">A deleted account</span>}
                <span className="text-ink-soft"> ({f.role}) about </span>
                {f.other.id
                  ? <Link href={hqMemberUrl(f.other.id)} className="font-medium hover:underline">{f.other.name ?? "a member"}</Link>
                  : <span className="text-ink-soft">{f.other.name ? `${f.other.name} (account deleted)` : "a deleted account"}</span>}
              </p>
              {f.note && <p className="my-3 max-w-prose whitespace-pre-wrap break-words font-display leading-relaxed text-ink">{f.note}</p>}
              <p className="text-sm text-ink-muted">
                {f.listingId !== null
                  ? <Link href={`/admin/operations?tab=offers&offer=${f.listingId}`} className="underline underline-offset-2">{f.listingTitle}</Link>
                  : f.listingTitle}
                {f.startsOn !== null && f.endsOn !== null ? ` · ${formatRange(f.startsOn, f.endsOn)}`
                  : f.endsOn !== null ? ` · until ${formatDay(f.endsOn)}` : ""}
                {f.cancelled && " · cancelled"}
                {f.stayId !== null && ` · stay #${f.stayId}`}{" · answered "}{date(f.createdAt)}
                {f.updatedAt.getTime() - f.createdAt.getTime() > 60_000 && `, changed ${date(f.updatedAt)}`}
                {f.handledAt && ` · closed ${date(f.handledAt)}${f.handledByName ? ` by ${f.handledByName}` : ""}`}
              </p>
              {f.hold && <p className={`mt-2 text-sm whitespace-pre-wrap ${f.hold.due ? "font-medium" : ""}`}>
                {f.hold.due ? "Time to look at this again" : "Kept for a legal claim"} · review on {formatDay(toDayNumber(f.hold.until))} · {f.hold.reason}
              </p>}
              {canDoRoutineWork && f.mood === "not_right" && <div className="mt-4"><ConcernActions feedbackId={f.id} open={f.flagOpen}
                hold={f.hold} accountGone={f.accountGone} dates={{ min: fromDayNumber(today + 1), max: fromDayNumber(today + HOLD_MAX_DAYS) }} /></div>}
            </article>
          ))}
        </div>
      )}

      </>}
      </>}
      {showDeclarations && <section className="mt-4">
        <MembershipTabs current="declarations" />
        {declarations.length === 0 && <p>No cancellations or withdrawals yet.</p>}
        <ul className={declarations.length ? "mt-3 divide-y divide-line-strong border-y border-line-strong" : ""}>
          {declarations.map((entry) => <li key={entry.id} id={`declaration-${entry.id}`} className="scroll-mt-6 break-words py-5">
            <h2 className="v6-h3 flex flex-wrap items-center gap-x-3 text-petrol">{entry.kind === "withdraw" ? "Withdrawal" : "Cancellation"} · {entry.name}
              {entry.kind === "withdraw" && !entry.reviewedAt && <span className="bg-gold px-1.5 font-retro text-lg leading-tight text-petrol-deep">To look at</span>}</h2>
            <p>{entry.email}{entry.contractRef && (!entry.accountUserId || !entry.contractRef.startsWith("sub_")) ? ` · Contract ${entry.contractRef}` : ""}</p>
            {entry.accountUserId && <Link className="v6-link" href={`/admin/membership?member=${encodeURIComponent(entry.accountUserId)}`}>Open membership record</Link>}
            <p>Received {dateTime(entry.submittedAt)} · {entry.confirmedAt ? "Receipt sent" : "Receipt pending"}</p>
            <p>{entry.effectiveAt ? `Effective ${dateTime(entry.effectiveAt)}` : entry.reviewedAt ? `Reviewed ${dateTime(entry.reviewedAt)}` : "Needs review"}</p>
            {entry.desiredDate && <p>Requested end {entry.desiredDate}</p>}
            {entry.reason && <p className="my-2 max-w-prose whitespace-pre-wrap font-display leading-relaxed">{entry.reason}</p>}
            {canWrite && withdrawalReviewsEnabled && entry.kind === "withdraw" && !entry.reviewedAt && <WithdrawalReview id={entry.id} />}
          </li>)}
        </ul>
      </section>}

      {showMembers && <>
      <div id="members" />
      {selectedMember && <Link href="/admin?view=members" className="v6-link inline-flex min-h-11 items-center">All members</Link>}
      {selectedMember && memberDetails && <article id="member-detail" className="mt-4 scroll-mt-6">
        <div className="flex flex-wrap items-start gap-4">
          <AvatarZoom name={selectedMember.person.name} image={selectedMember.person.image} size={64} />
          <div className="min-w-0 grow basis-28">
            <h2 className="v6-h2 break-words text-petrol">{selectedMember.person.name ?? "No name"}</h2>
            <p className="font-medium">{memberStatusNow(selectedMember.person)}</p>
            <p className="break-words text-sm">{selectedMember.person.telegramHandle
              ? <a className="v6-link" href={telegramUrl(selectedMember.person.telegramHandle)} target="_blank" rel="noopener noreferrer">{selectedMember.person.telegramHandle} on Telegram</a>
              : "No Telegram username"}</p>
          </div>
          {memberActions(selectedMember.person)}
        </div>
        {flagNote(selectedMember.person.id)}
        <dl className="mt-5 grid grid-cols-2 gap-x-6 gap-y-4 border-y border-line-strong py-4 text-sm sm:grid-cols-4">
          <div><dt className="text-ink-muted">Signed up</dt><dd>{date(selectedMember.person.createdAt)}</dd></div>
          <div><dt className="text-ink-muted">ID check</dt><dd>{selectedMember.person.idCheckStatus === "none" ? "Not done" : hqStatusLabel(selectedMember.person.idCheckStatus)}{identityMethodLabel(selectedMember.person)}</dd></div>
          <div><dt className="text-ink-muted">Paid membership</dt><dd><Link href={`/admin/membership?member=${encodeURIComponent(selectedMember.person.id)}`} className="v6-link">{
            selectedMember.person.billingStatus ? hqStatusLabel(selectedMember.person.billingStatus) : "None"}</Link></dd></div>
          <div><dt className="text-ink-muted">Came through</dt><dd>{selectedMember.inviter
            ? <Link href={hqMemberUrl(selectedMember.inviter.id)} className="v6-link">{who(selectedMember.inviter)}</Link>
            : selectedMember.person.communityEntrySource === "telegram" ? "The Telegram group"
            : selectedMember.person.communityEntrySource === "invitation" ? "A personal invitation" : "Not recorded"}</dd></div>
        </dl>
        {memberDetails[6].length > 0 && <MemberSection title={`Reports about them (${memberDetails[6].length})`}>
          <ul className="space-y-1">{memberDetails[6].map(row => <li key={row.id}>
            {row.category ? reportCategoryLabel(row.category, reportLocale, row.is_search ? "search" : "offer") : "No category"} · {date(new Date(Number(row.created_at)))} · {
              row.status === "open" ? <Link className="v6-link" href="/admin?view=reports">Still open</Link> : row.status === "dismissed" ? "Dismissed" : "Handled"}
          </li>)}</ul>
        </MemberSection>}
        <MemberSection title="Homes and searches" empty="Nothing posted yet.">
          {memberDetails[0].length + memberDetails[1].length > 0 && <ul className="space-y-1">
            {memberDetails[0].map(row => <li key={row.id}><Link href={`/admin/operations?tab=offers&offer=${row.id}`} className="v6-link">{row.title}</Link> · {hqStatusLabel(row.status)}</li>)}
            {memberDetails[1].map(row => <li key={`search-${row.id}`}><Link href={`/admin/operations?tab=searches&search=${row.id}`} className="v6-link">Search in {row.city}</Link> · {hqStatusLabel(row.status)}</li>)}
          </ul>}
        </MemberSection>
        <MemberSection title="Stays" empty="No stays yet.">
          {memberDetails[2].length > 0 && <ul className="space-y-1">{memberDetails[2].map((row, i) => <li key={i}>{row.listing_title}
            {row.starts_on != null && row.ends_on != null && ` · ${formatRange(row.starts_on, row.ends_on)}`}{row.cancelled ? " · cancelled" : row.denied ? " · didn’t take place" : ""}</li>)}</ul>}
        </MemberSection>
        <MemberSection title="About them" empty="No text on their profile and no answers from the application.">
          {(selectedMember.person.bio || memberDetails[4][0]?.application?.motivation) && <>
            {selectedMember.person.bio && <p className="max-w-prose whitespace-pre-wrap break-words">{selectedMember.person.bio}</p>}
            <ApplicationDetails application={memberDetails[4][0]?.application ?? null} de={deReports} />
          </>}
        </MemberSection>
        <MemberSection title={memberDetails[5].length ? `People they invited (${memberDetails[5].length})` : "People they invited"} empty="Nobody yet.">
          {memberDetails[5].length > 0 && <ul className="space-y-1">
            {memberDetails[5].map(invitee => <li key={invitee.id}>
              <Link href={hqMemberUrl(invitee.id)} className="v6-link">{who(invitee)}</Link>
              {" · "}{memberStatusLabel(invitee)}
            </li>)}
          </ul>}
        </MemberSection>
        <MemberSection title="What HQ did" empty="Nothing so far.">
          {memberDetails[3].length > 0 && <ul className="space-y-1">{memberDetails[3].map((row, i) => <li key={i}>{date(row.created_at)} · {hqActionLabel(row.action)}{row.reason && ` · ${hqReasonLabel(row.reason)}`}</li>)}</ul>}
        </MemberSection>
      </article>}
      {!selectedMember && <>
        {member && <p className="mt-4" role="status">This account doesn’t exist any more.</p>}
        <form action="/admin" className="mt-4 flex flex-wrap items-end gap-2">
          <input type="hidden" name="view" value="members" />
          <label className="grow basis-56"><span className="label">Name, email or Telegram username</span>
            <input name="q" defaultValue={q} className="field" maxLength={100} /></label>
          <label className="grow basis-48 sm:grow-0"><span className="label">Status</span>
            <select name="memberStatus" className="field" defaultValue={memberStatus ?? ""}>
              <option value="">All accounts</option><option value="active">Active</option>
              <option value="awaiting">Approved, not active yet</option><option value="applying">Not approved yet</option>
              <option value="suspended">Suspended or removed</option>
              <option value="flagged">Flagged</option><option value="deleted">Deleted with retained flag</option>
            </select>
          </label>
          <button className="btn btn-secondary">Search</button>
        </form>
        {memberStatus !== "deleted" && <p role="status" className="mt-4 text-sm text-ink-muted tabular-nums">{listedMembers.length
          ? `${listedMembers.length} ${listedMembers.length === 1 ? "person" : "people"}` : "Nobody matches this search."}</p>}
      <div className="mt-2 divide-y divide-line-strong border-y border-line-strong">
        {memberStatus !== "deleted" && listedMembers.map(({ person, inviter }) => <div key={person.id} className="flex items-start gap-3 py-3 text-sm">
          <AvatarZoom name={person.name} image={person.image} size={40} />
          <div className="min-w-0 flex-1">
            <p className="break-words text-base"><Link href={hqMemberUrl(person.id)} className="font-medium text-petrol hover:underline">{person.name ?? "No name"}</Link>{" "}
              <span className="text-sm text-ink-muted">{person.telegramHandle}</span></p>
            <p className="text-ink-muted">{memberStatusNow(person)} · Since {date(person.communityActivatedAt ?? person.onboardingCompletedAt ?? person.createdAt)}
              {inviter && ` · Invited by ${inviter.name ?? who(inviter)}`}</p>
            {flagNote(person.id)}
          </div>
          {memberActions(person)}
        </div>)}
        {(memberStatus === "deleted" || memberStatus === "flagged") && flags.filter(flag => flag.retainedAt && !query).map(flag =>
          <div id={`safety-flag-${flag.id}`} className="flex items-start gap-3 py-3 text-sm" key={flag.id}>
            <div className="min-w-0 flex-1">
              <p className="font-medium">Deleted account · Flag retained</p>
              <p>{safetyReasons[flag.reason]} · Since {date(flag.createdAt)} · Until {date(flag.expiresAt)}</p>
              <p className="break-words text-xs text-ink-soft">Recorded by {flag.actorId}</p>
              <p className="whitespace-pre-wrap break-words">{flag.context}</p>
            </div>
            {canWrite && <HqMemberActions target={flag.id} name="Retained safety flag" choices={[
              { action: "correct-retained-flag", label: "Correct safety flag", categories: retentionReasons, category: flag.reason, context: flag.context },
              { action: "remove-retained-flag", label: "Remove safety flag" },
            ]} />}
          </div>)}
      </div>
      </>}
      </>}
    </div>
  );
}

function MemberSection({ title, empty, children }: { title: string; empty?: string; children: React.ReactNode }) {
  return <section className="border-b border-line-strong py-4 text-sm">
    <h3 className="v6-h3 mb-2 text-petrol">{title}</h3>
    {children || <p className="text-ink-muted">{empty}</p>}
  </section>;
}

function ApplicationDetails({ application, de }: { application: ApplicationProfile | null; de: boolean }) {
  if (!application || !application.motivation) return null;
  const link = normaliseApplicationSocialLink(application.socialUrl);
  const href = "url" in link ? link.url : null;
  const legacyQuestion = de ? "Was führt dich zu SimbaCasa?" : "What brings you to SimbaCasa?";
  const question = isApplicationQuestion(application.question) ? applicationQuestions[application.question] : legacyQuestion;
  return (
    <details open className="mt-3 text-sm text-ink-soft">
      <summary className="cursor-pointer font-medium text-petrol">{de ? "Antworten zur Bewerbung" : "Application answers"}</summary>
      <dl className="mt-2 space-y-3">
        {application.referralSource && (
          <div><dt className="font-medium">How did you hear about us?</dt><dd>{referralOptions[application.referralSource]}</dd></div>
        )}
        <div><dt className="font-medium">{question}</dt><dd className="whitespace-pre-wrap break-words">{application.motivation}</dd></div>
        {application.littleThing && (
          <div><dt className="font-medium">{profilePrompts[application.littleThing.prompt]}</dt>
            <dd className="whitespace-pre-wrap break-words">{application.littleThing.answer}</dd></div>
        )}
        {application.previousQuestionAnswer && (
          <div><dt className="font-medium">{applicationQuestions[application.previousQuestionAnswer.question]}</dt>
            <dd className="whitespace-pre-wrap break-words">{application.previousQuestionAnswer.answer}</dd></div>
        )}
        {application.legacyMotivation && (
          <div><dt className="font-medium">{legacyQuestion}</dt><dd className="whitespace-pre-wrap break-words">{application.legacyMotivation}</dd></div>
        )}
        <div>
          <dt className="font-medium">{de ? "Social Media oder persönliche Website" : "Social media or personal website"}</dt>
          <dd className="break-all">{href ? (
            <a href={href} target="_blank" rel="noopener noreferrer" className="v6-link">{socialLabel(href) ?? href}</a>
          ) : (de ? "Kein Link angegeben" : "No link shared")}</dd>
        </div>
      </dl>
    </details>
  );
}
