import { and, count, eq, gt, inArray, isNull, like, or, sql as dbSql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { getDb } from "@/db";
import { billingEmailDispatches, reports, supportRequests } from "@/db/schema";
import { accountEmailDeliveryAvailable, billingDispatchReady, sendAccountEmail } from "./billing-email";
import { reportCategoryLabel } from "./report-categories";
import { REPORTED_AGAIN } from "./report-follow-up";

/** Reports and contact requests go here on every environment. */
const supportInbox = "hello@simbacasa.com";

function supportNotificationConfig() {
  if (!accountEmailDeliveryAvailable(supportInbox)) {
    return { blocker: "Account email delivery is unavailable for the support inbox." };
  }
  return { to: supportInbox };
}

export function supportNotificationBlocker() {
  return supportNotificationConfig().blocker;
}

/** At most this many contact form emails in 24 hours, because the email account has a daily limit (Boris, 27 Dec 2026). */
const CONTACT_EMAILS_A_DAY = 20;

async function contactEmailsLeft(now = new Date()) {
  const [row] = await getDb().select({ n: count() }).from(billingEmailDispatches).where(and(
    like(billingEmailDispatches.key, "support:contact:%"), gt(billingEmailDispatches.attemptedAt, new Date(now.getTime() - 86_400_000))));
  return CONTACT_EMAILS_A_DAY - row.n;
}

/** A report that somebody added to gets a new key, so the inbox hears about it again. */
export const reportEmailKey = dbSql<string>`'support:report:' || ${reports.id}::text
  || CASE WHEN position(${REPORTED_AGAIN}::text in ${reports.reason}) > 0 THEN ':' || array_length(string_to_array(${reports.reason}, ${REPORTED_AGAIN}::text), 1) ELSE '' END`;

export async function notifySupport(kind: "contact" | "report", id: number | string) {
  const { to } = supportNotificationConfig();
  if (!to) return;
  const db = getDb();
  if (kind === "contact") {
    // The daily job puts the rest into one summary. HQ shows every message straight away.
    if (await contactEmailsLeft() <= 0) return;
    if (await sendAccountEmail(`support:contact:${id}`, to, "New contact request",
      `A new contact request is available in HQ under Support & Reports. Reference: ${id}.`)) {
      await db.update(supportRequests).set({ notifiedAt: new Date() }).where(eq(supportRequests.id, String(id)));
    }
    return;
  }
  const [report] = await db.select({
    key: reportEmailKey, category: reports.category, member: reports.memberReport, review: reports.reviewId, search: reports.requestId, again: dbSql<boolean>`position(${REPORTED_AGAIN}::text in ${reports.reason}) > 0`,
  }).from(reports).where(eq(reports.id, Number(id)));
  if (!report) return;
  const about = report.member ? "About a member" : report.review ? "About a stay review" : report.category ? reportCategoryLabel(report.category, "en", report.search ? "search" : "offer") : "Something else";
  if (!await sendAccountEmail(report.key, to, `${report.again ? "Reported again" : "New report"}: ${about}`,
    `${report.again ? "Someone added to a report" : "A new report is available"} in HQ under Support & Reports.\n\nReason: ${about}\nReference: ${id}`)) return;
  await db.update(reports).set({ notifiedAt: new Date() }).where(eq(reports.id, Number(id)));
}

/** One email for all contact requests that didn't get their own. */
async function sendContactSummary(ids: string[]) {
  const { to } = supportNotificationConfig();
  if (!to || !ids.length) return;
  if (await sendAccountEmail(`support:contact-summary:${new Date().toISOString().slice(0, 10)}`, to,
    `${ids.length} more contact ${ids.length === 1 ? "request" : "requests"}`,
    `${ids.length} more contact ${ids.length === 1 ? "request is" : "requests are"} waiting in HQ under Support & Reports. We send at most ${CONTACT_EMAILS_A_DAY} single emails a day, so this one covers the rest.`)) {
    await getDb().update(supportRequests).set({ notifiedAt: new Date() }).where(inArray(supportRequests.id, ids));
  }
}

export async function retrySupportNotifications() {
  if (supportNotificationBlocker()) return;
  const db = getDb();
  const dispatch = alias(billingEmailDispatches, "support_dispatch");
  const ready = or(isNull(dispatch.key), billingDispatchReady(dispatch, new Date()));
  const [contacts, pendingReports] = await Promise.all([
    db.select({ id: supportRequests.id }).from(supportRequests)
      .leftJoin(dispatch, eq(dispatch.key, dbSql`'support:contact:' || ${supportRequests.id}::text`))
      .where(and(isNull(supportRequests.notifiedAt), ready)).orderBy(supportRequests.createdAt),
    db.select({ id: reports.id }).from(reports)
      .leftJoin(dispatch, eq(dispatch.key, reportEmailKey))
      .where(and(eq(reports.notificationQueued, true), isNull(reports.notifiedAt), ready)).orderBy(reports.createdAt).limit(20),
  ]);
  const single = contacts.slice(0, Math.max(0, await contactEmailsLeft()));
  for (const { id } of single) await notifySupport("contact", id);
  await sendContactSummary(contacts.slice(single.length).map(({ id }) => id));
  for (const { id } of pendingReports) await notifySupport("report", id);
}
