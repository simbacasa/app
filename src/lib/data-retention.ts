/**
 * The daily clean-up. Each rule says which records it watches and since when. A record is due once
 * that date is older than the rule's period in data-retention-policy.ts.
 *
 * HQ shows what is due. Every record is checked again inside the transaction that deletes it, so
 * someone who signs in or edits just before is safe.
 */
import { eq, inArray, or, sql, type SQL } from "drizzle-orm";
import { getDb } from "@/db";
import {
  accountEmailChallenges, accounts, contactReveals, deletionCleanup, houseGuideShares, housingRequests, listings, publishingDrafts, savedPosts, users,
} from "@/db/schema";
import { deleteAccount, draftPhotoKeys, ownAvatarKey, photoTasks, postCleanupTasks } from "./account-deletion";
import { sendAccountEmail } from "./billing-email";
import { siteUrl } from "./bot";
import { cutoff, deletedFrom, keepFor, periodLabel, openConcernReminder, photoSweepAllowed, suspensionReminder, type Period } from "./data-retention-policy";
import { billingDate } from "./membership-contract";
import { fromDayNumber, todayInBerlin } from "./dates";
import { deletePhoto, storedListingUploads } from "./photos";
import { withPostOwnerLock, type Executor, type Tx } from "./post-limits";
import { emailCatalogue } from "./transactional-email/render";

type StillDue = (tx: Executor) => Promise<boolean>;

type Rule = {
  key: string;
  title: string;
  period: Period;
  /** SELECT id (text), owner (text), label (text), since (timestamptz) of everything this rule watches. */
  records: SQL;
  /** Handles one record and says whether it did anything. */
  remove: (record: { id: string; owner: string; since: Date }, stillDue: StillDue, now: Date) => Promise<boolean>;
} | {
  key: string;
  title: string;
  period: Period;
  records: SQL;
  /** Plain rows that nothing else hangs off: [table, id column]. */
  table: [SQL, SQL];
  /** Too many or too private to show one by one. */
  countOnly?: boolean;
};

const PER_RULE = 100;

const name = sql.raw("coalesce(u.name, 'No name')");
const notStaff = sql.raw("NOT u.is_admin AND NOT EXISTS (SELECT 1 FROM hq_accounts h WHERE h.user_id = u.id)");
const paying = sql.raw(`(EXISTS (SELECT 1 FROM publishing_memberships p WHERE p.user_id = u.id AND p.ends_at > now())
  OR EXISTS (SELECT 1 FROM membership_billing b WHERE b.user_id = u.id AND b.subscription_id IS NOT NULL
    AND b.status IN ('active', 'past_due', 'unpaid', 'trialing')))`);
// Letting someone back in changes the kind of the old entry, so only a removal that still applies counts.
const removed = sql.raw(`users u JOIN (SELECT user_id, max(created_at) AS at FROM membership_billing_events
  WHERE kind = 'member-removed' GROUP BY user_id) r ON r.user_id = u.id AND u.is_banned`);
const detailsLeft = sql.raw(`(u.bio IS NOT NULL OR u.image IS NOT NULL OR u.telegram_handle IS NOT NULL OR u.social_url IS NOT NULL
  OR u.whatsapp_number IS NOT NULL OR u.application_profile IS NOT NULL OR u.application_followup_answer IS NOT NULL
  OR u.profile_answers <> '{}'::jsonb
  OR EXISTS (SELECT 1 FROM listings l WHERE l.host_id = u.id) OR EXISTS (SELECT 1 FROM housing_requests s WHERE s.seeker_id = u.id)
  OR EXISTS (SELECT 1 FROM publishing_drafts d WHERE d.owner_id = u.id))`);
const inactive = sql`FROM users u WHERE u.member_status = 'member' AND NOT u.is_banned AND ${notStaff} AND NOT ${paying}`;

const removeAccount = async ({ id }: { id: string }, stillDue: StillDue) => (await deleteAccount(id, undefined, stillDue)).deleted;

const rules: Rule[] = [
  {
    key: "removed-member-details", title: "Removed members: profile, photos, posts and drafts", period: keepFor.removedMemberDetails,
    records: sql`SELECT u.id, u.id AS owner, ${name} AS label, r.at AS since FROM ${removed} WHERE ${notStaff} AND ${detailsLeft}`,
    remove: ({ id }, stillDue) => withPostOwnerLock(id, async tx => {
      if (!await stillDue(tx)) return false;
      const [person] = await tx.select({ image: users.image }).from(users).where(eq(users.id, id));
      const offers = (await tx.select({ id: listings.id }).from(listings).where(eq(listings.hostId, id))).map(row => row.id);
      const searches = (await tx.select({ id: housingRequests.id }).from(housingRequests).where(eq(housingRequests.seekerId, id))).map(row => row.id);
      const avatar = ownAvatarKey(person.image);
      const posts = await postCleanupTasks(tx, offers, searches);
      const posted = new Set(posts.map(task => task.ref));
      await queue(tx, [...posts, ...photoTasks([...await draftPhotoKeys(tx, id), ...(avatar ? [avatar] : [])].filter(key => !posted.has(key)))]);
      await tx.delete(publishingDrafts).where(eq(publishingDrafts.ownerId, id));
      await tx.delete(listings).where(eq(listings.hostId, id));
      await tx.delete(housingRequests).where(eq(housingRequests.seekerId, id));
      await tx.delete(savedPosts).where(eq(savedPosts.userId, id));
      await tx.delete(houseGuideShares).where(eq(houseGuideShares.guestId, id));
      await tx.delete(contactReveals).where(or(eq(contactReveals.viewerId, id), eq(contactReveals.memberId, id)));
      await tx.delete(accountEmailChallenges).where(eq(accountEmailChallenges.userId, id));
      // The stored Telegram sign-in holds their picture and username. The next sign-in brings its own.
      await tx.update(accounts).set({ idToken: null, accessToken: null, refreshToken: null }).where(eq(accounts.userId, id));
      await tx.update(users).set({
        bio: null, image: null, telegramHandle: null, socialUrl: null, whatsappNumber: null, profileAnswers: {}, inviteCode: null,
        applicationProfile: null, applicationFollowupQuestion: null, applicationFollowupAnswer: null, onboardingReturnPath: null,
      }).where(eq(users.id, id));
      return true;
    }),
  },
  {
    key: "removed-member-record", title: "Removed members: the short record and the rejoin block", period: keepFor.removedMemberRecord,
    records: sql`SELECT u.id, u.id AS owner, ${name} AS label, r.at AS since FROM ${removed} WHERE ${notStaff}`,
    remove: removeAccount,
  },
  {
    key: "declined-applications", title: "Declined applications", period: keepFor.declinedApplication,
    records: sql`SELECT u.id, u.id AS owner, ${name} AS label, coalesce(u.reviewed_at, u.updated_at) AS since
      FROM users u WHERE u.member_status = 'rejected' AND ${notStaff}`,
    remove: removeAccount,
  },
  {
    // Applications that wait for us are left alone. A question we asked and nobody answered is the applicant's turn.
    key: "unfinished-applications", title: "Unfinished applications", period: keepFor.unfinishedApplication,
    records: sql`SELECT u.id, u.id AS owner, ${name} AS label, greatest(u.last_seen_at, u.application_followup_requested_at) AS since
      FROM users u WHERE u.member_status = 'pending' AND NOT u.is_banned AND u.id_check_status <> 'submitted' AND ${notStaff}
        AND (u.join_requested_at IS NULL OR (u.application_followup_requested_at IS NOT NULL AND u.application_followup_answered_at IS NULL))`,
    remove: removeAccount,
  },
  {
    // A request runs for 30 days, and longer after a yes. Anyone who started an application is an unfinished application instead.
    key: "invitation-requests", title: "People who only asked for an invitation", period: keepFor.unansweredInvitationRequest,
    records: sql`SELECT u.id, u.id AS owner, ${name} AS label, max(r.expires_at) - interval '1 month' AS since
      FROM users u JOIN shared_post_invitation_requests r ON r.requester_id = u.id
      WHERE u.member_status = 'pending' AND NOT u.is_banned AND u.join_requested_at IS NULL AND u.invited_by_id IS NULL
        AND u.community_entry_source IS NULL AND u.application_profile IS NULL AND u.id_check_status = 'none' AND ${notStaff}
      GROUP BY u.id`,
    remove: removeAccount,
  },
  {
    key: "inactive-warning", title: "Unused accounts: warning email", period: keepFor.inactiveAccountWarning,
    records: sql`SELECT u.id, u.id AS owner, ${name} AS label, u.last_seen_at AS since ${inactive}
      AND (u.inactivity_warned_at IS NULL OR u.inactivity_warned_at <= u.last_seen_at)`,
    remove: async ({ id, since }, stillDue, now) => {
      const [person] = await getDb().select({ email: users.accountEmail, verified: users.accountEmailVerifiedAt }).from(users).where(eq(users.id, id));
      // Without a warning there is no deletion. HQ keeps showing anyone we can't write to.
      if (!person?.email || !person.verified || !await stillDue(getDb())) return false;
      const { subject, text, design } = inactivityWarning(since, now);
      if (!await sendAccountEmail(`account-inactive:${id}:${since.toISOString().slice(0, 10)}`, person.email, subject, text, design)) return false;
      await getDb().update(users).set({ inactivityWarnedAt: now }).where(eq(users.id, id));
      return true;
    },
  },
  {
    // Due two years after the last visit and never less than a month after the warning.
    key: "inactive-accounts", title: "Unused accounts, after the warning", period: keepFor.inactiveAccount,
    records: sql`SELECT u.id, u.id AS owner, ${name} AS label, greatest(u.last_seen_at, u.inactivity_warned_at
        - ${keepFor.inactiveAccountWarning.months}::int * interval '1 month') AS since ${inactive}
      AND u.inactivity_warned_at > u.last_seen_at`,
    remove: removeAccount,
  },
  {
    key: "drafts", title: "Saved drafts", period: keepFor.draft,
    records: sql`SELECT d.id::text AS id, d.owner_id AS owner, 'Home ' || d.kind || ' draft by ' || ${name} AS label, d.updated_at AS since
      FROM publishing_drafts d JOIN users u ON u.id = d.owner_id`,
    remove: ({ id, owner }, stillDue) => withPostOwnerLock(owner, async tx => {
      if (!await stillDue(tx)) return false;
      const keys = await draftPhotoKeys(tx, owner, id);
      await tx.delete(publishingDrafts).where(eq(publishingDrafts.id, id));
      const elsewhere = new Set(await draftPhotoKeys(tx, owner));
      const listed = keys.length ? await tx.execute<{ key: string }>(sql`SELECT r2_key AS key FROM listing_photos
        WHERE r2_key IN (${sql.join(keys.map(key => sql`${key}`), sql`, `)})`) : [];
      for (const row of listed) elsewhere.add(row.key);
      await queue(tx, photoTasks(keys.filter(key => !elsewhere.has(key))));
      return true;
    }),
  },
  {
    key: "ended-posts", title: "Ended posts", period: keepFor.endedPost,
    records: sql`SELECT 'offer:' || l.id AS id, l.host_id AS owner, l.title || ' by ' || ${name} AS label, l.ended_at AS since
        FROM listings l JOIN users u ON u.id = l.host_id WHERE l.status IN ('taken', 'archived') AND l.ended_at IS NOT NULL
      UNION ALL SELECT 'search:' || s.id, s.seeker_id, 'Search in ' || coalesce(s.city, 'any city') || ' by ' || ${name}, s.ended_at
        FROM housing_requests s JOIN users u ON u.id = s.seeker_id WHERE s.status IN ('found', 'closed', 'expired') AND s.ended_at IS NOT NULL`,
    remove: ({ id, owner }, stillDue) => withPostOwnerLock(owner, async tx => {
      if (!await stillDue(tx)) return false;
      const [kind, number] = id.split(":");
      const ids = [Number(number)];
      await queue(tx, await postCleanupTasks(tx, kind === "offer" ? ids : [], kind === "offer" ? [] : ids));
      if (kind === "offer") await tx.delete(listings).where(inArray(listings.id, ids));
      else await tx.delete(housingRequests).where(inArray(housingRequests.id, ids));
      return true;
    }),
  },
  {
    key: "stay-claims", title: "Stays guests told us about", period: keepFor.stayClaim,
    records: sql`SELECT id::text AS id, '' AS owner, 'Stay at ' || listing_title AS label, greatest(created_at, answered_at, team_asked_at) AS since FROM stay_claims`,
    table: [sql`stay_claims`, sql`id`],
  },
  {
    key: "contact-messages", title: "Solved contact messages", period: keepFor.solvedContactMessage,
    records: sql`SELECT m.id::text AS id, '' AS owner, initcap(m.topic) || ' message from ' || m.reply_email AS label, m.resolved_at AS since
      FROM support_requests m WHERE m.status = 'resolved' AND m.resolved_at IS NOT NULL`,
    table: [sql`support_requests`, sql`id`],
  },
  {
    key: "handled-reports", title: "Handled reports", period: keepFor.handledReport,
    records: sql`SELECT id::text AS id, '' AS owner, 'Report #' || id AS label, to_timestamp(resolved_at / 1000.0) AS since
      FROM reports WHERE status = 'actioned' AND resolved_at IS NOT NULL`,
    table: [sql`reports`, sql`id`],
  },
  {
    key: "dismissed-reports", title: "Dismissed reports", period: keepFor.dismissedReport,
    records: sql`SELECT id::text AS id, '' AS owner, 'Report #' || id AS label, to_timestamp(resolved_at / 1000.0) AS since
      FROM reports WHERE status = 'dismissed' AND resolved_at IS NOT NULL`,
    table: [sql`reports`, sql`id`],
  },
  {
    key: "stay-feedback", title: "Private stay feedback", period: keepFor.stayFeedback,
    records: sql`SELECT id::text AS id, '' AS owner, 'Feedback #' || id AS label, created_at AS since FROM stay_feedback WHERE mood <> 'not_right'`,
    table: [sql`stay_feedback`, sql`id`],
  },
  {
    key: "closed-concerns", title: "Closed concerns about a stay", period: keepFor.closedConcern,
    records: sql`SELECT id::text AS id, '' AS owner, 'Concern #' || id AS label, coalesce(handled_at, updated_at) AS since
      FROM stay_feedback WHERE mood = 'not_right' AND NOT flag_open AND kept_details->'hold' IS NULL`,
    table: [sql`stay_feedback`, sql`id`],
  },
  {
    key: "hq-log", title: "HQ log", period: keepFor.hqLog, countOnly: true,
    records: sql`SELECT id::text AS id, '' AS owner, action AS label, created_at AS since FROM hq_audit`,
    table: [sql`hq_audit`, sql`id`],
  },
  {
    key: "contract-emails", title: "Contract emails of deleted accounts", period: keepFor.contractRecord,
    records: sql`SELECT key AS id, '' AS owner, subject || ' to ' || recipient AS label, sent_at AS since FROM kept_contract_emails`,
    table: [sql`kept_contract_emails`, sql`key`],
  },
  {
    key: "declarations", title: "Cancellation and withdrawal forms", period: keepFor.contractRecord,
    records: sql`SELECT id, '' AS owner, initcap(kind) || ' by ' || name AS label, submitted_at AS since FROM membership_declarations`,
    table: [sql`membership_declarations`, sql`id`],
  },
  {
    key: "sessions", title: "Expired sign-ins", period: keepFor.technicalRecord, countOnly: true,
    records: sql`SELECT id, '' AS owner, '' AS label, expires_at AS since FROM sessions`,
    table: [sql`sessions`, sql`id`],
  },
  {
    key: "finished-cleanup", title: "Finished clean-up tasks", period: keepFor.technicalRecord, countOnly: true,
    records: sql`SELECT id::text AS id, '' AS owner, '' AS label, done_at AS since FROM deletion_cleanup
      WHERE done_at IS NOT NULL AND kind IN ('telegram_post', 'r2_object')`,
    table: [sql`deletion_cleanup`, sql`id`],
  },
];

function inactivityWarning(lastSeen: Date, now: Date) {
  const twoYears = deletedFrom(keepFor.inactiveAccount, lastSeen);
  const month = deletedFrom({ months: keepFor.inactiveAccount.months - keepFor.inactiveAccountWarning.months }, now);
  const date = billingDate(twoYears > month ? twoYears : month, "en");
  const actionUrl = siteUrl("/profile");
  const { subject } = emailCatalogue["account-inactive"].en;
  return {
    subject, design: { scenario: "account-inactive" as const, locale: "en" as const, actionUrl },
    text: `You haven’t visited SimbaCasa for almost two years. We don’t keep unused accounts, so we’ll delete yours on ${date}. Your profile and posts go with it.\n\nWould you like to stay? Sign in once before then and everything stays as it is.\n\n${actionUrl}`,
  };
}

async function queue(tx: Tx, tasks: (typeof deletionCleanup.$inferInsert)[]) {
  if (tasks.length) await tx.insert(deletionCleanup).values(tasks);
}

const before = (rule: Rule, now: Date) => sql`due.since < ${cutoff(rule.period, now).toISOString()}::timestamptz`;

async function dueRecords(rule: Rule, now: Date, limit: number) {
  const rows = await getDb().execute<{ id: string; owner: string; label: string; since: string }>(
    sql`SELECT due.id, due.owner, due.label, due.since FROM (${rule.records}) due WHERE ${before(rule, now)} ORDER BY due.since, due.id LIMIT ${limit}`);
  return [...rows].map(row => ({ ...row, since: new Date(row.since) }));
}

async function removeDue(rule: Rule, now: Date) {
  if ("table" in rule) {
    const [table, id] = rule.table;
    const rows = await getDb().execute(sql`DELETE FROM ${table} WHERE ${id}::text IN (
      SELECT due.id FROM (${rule.records}) due WHERE ${before(rule, now)}) RETURNING 1`);
    return { removed: rows.length, failed: 0 };
  }
  let removed = 0, failed = 0;
  for (const record of await dueRecords(rule, now, PER_RULE)) {
    const stillDue: StillDue = async tx => (await tx.execute(
      sql`SELECT 1 FROM (${rule.records}) due WHERE due.id = ${record.id} AND ${before(rule, now)}`)).length > 0;
    try {
      if (await rule.remove(record, stillDue, now)) removed++;
    } catch {
      failed++;
      console.warn(`Data clean-up: one record in ${rule.key} could not be removed; it is tried again tomorrow.`);
    }
  }
  return { removed, failed };
}

/** Photos uploaded by accounts that no longer exist. A week's grace covers uploads that are still in progress. */
export async function leftoverPhotos(now = new Date()) {
  const people = new Set((await getDb().select({ id: users.id }).from(users)).map(row => row.id));
  const keys: string[] = [];
  let stored = 0;
  for await (const photo of storedListingUploads()) {
    stored++;
    if (!people.has(photo.owner) && photo.uploadedAt.getTime() < now.getTime() - 7 * 86_400_000) keys.push(photo.key);
  }
  return { bucket: process.env.R2_BUCKET ?? "", stored, keys };
}

/** Runs once a day (src/app/api/cron/daily/route.ts). Counts only, so nothing personal reaches the logs. */
export async function runDataRetention(now = new Date()) {
  const counts: Record<string, number> = {};
  const failed: string[] = [];
  for (const rule of rules) {
    try {
      const result = await removeDue(rule, now);
      counts[rule.key] = result.removed;
      if (result.failed) failed.push(rule.key);
    } catch {
      failed.push(rule.key);
    }
  }
  if (photoSweepAllowed()) {
    try {
      const { keys } = await leftoverPhotos(now);
      for (const key of keys.slice(0, 500)) await deletePhoto(key);
      counts["leftover-photos"] = Math.min(keys.length, 500);
    } catch {
      failed.push("leftover-photos");
    }
  }
  const done = Object.entries(counts).filter(([key, total]) => total > 0 && key !== "sessions" && key !== "finished-cleanup");
  if (done.length) await getDb().execute(sql`INSERT INTO hq_audit (actor_id, action, reason)
    VALUES ('system', 'data-clean-up', ${done.map(([key, total]) => `${key}: ${total}`).join(", ")})`);
  return { counts, failed };
}

/** For HQ owners: what is due under each rule today, and when the next record will be. */
export async function retentionOverview(now = new Date()) {
  return Promise.all(rules.map(async rule => {
    const [totals] = await getDb().execute<{ kept: number; due: number; next: string | null }>(sql`
      SELECT count(*)::int AS kept, count(*) FILTER (WHERE ${before(rule, now)})::int AS due,
        min(due.since) FILTER (WHERE NOT (${before(rule, now)})) AS next FROM (${rule.records}) due`);
    const listed = "table" in rule && rule.countOnly;
    return {
      key: rule.key, title: rule.title, period: periodLabel(rule.period), kept: totals.kept, due: totals.due,
      next: totals.next ? deletedFrom(rule.period, new Date(totals.next)) : null,
      records: listed || !totals.due ? [] : await dueRecords(rule, now, 50),
    };
  }));
}

/** Members suspended for more than three months. A suspension is meant to be temporary, so HQ decides. */
export async function longSuspensions(now = new Date()) {
  const rows = await getDb().execute<{ id: string; name: string; since: string }>(sql`
    SELECT u.id, ${name} AS name, s.at AS since FROM users u
    JOIN LATERAL (SELECT max(a.created_at) AS at FROM hq_audit a WHERE a.target = u.id
      AND a.action IN ('member-suspended', 'member-moderation-suspended')) s ON true
    WHERE u.is_banned AND s.at < ${cutoff(suspensionReminder, now).toISOString()}::timestamptz
      AND NOT EXISTS (SELECT 1 FROM membership_billing_events e WHERE e.user_id = u.id AND e.kind = 'member-removed')
    ORDER BY s.at`);
  return [...rows].map(row => ({ ...row, since: new Date(row.since) }));
}

/** Concerns open for more than three months, and ones kept for a legal claim whose review day has come. HQ decides. */
export async function concernsToReview(now = new Date()) {
  const rows = await getDb().execute<{ id: number; since: string; hold: boolean }>(sql`
    SELECT id, created_at AS since, false AS hold FROM stay_feedback
      WHERE flag_open AND created_at < ${cutoff(openConcernReminder, now).toISOString()}::timestamptz
    UNION ALL SELECT id, (kept_details->'hold'->>'until')::date::timestamp AT TIME ZONE 'Europe/Berlin', true FROM stay_feedback
      WHERE NOT flag_open AND kept_details->'hold'->>'until' <= ${fromDayNumber(todayInBerlin(now))}
    ORDER BY since`);
  return [...rows].map(row => ({ ...row, since: new Date(row.since) }));
}
