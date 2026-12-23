import { and, eq, isNull, or, sql as dbSql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { getDb } from "@/db";
import { billingEmailDispatches, reports, supportRequests } from "@/db/schema";
import { accountEmailDeliveryAvailable, billingDispatchReady, sendAccountEmail } from "./billing-email";
import { isStagingEmailEnvironment } from "./membership-contract";

function supportNotificationConfig() {
  if (process.env.SUPPORT_NOTIFICATION_ENABLED !== "1") {
    return { blocker: "Support email dispatch is disabled." };
  }
  const to = isStagingEmailEnvironment() ? process.env.SUPPORT_TEST_INBOX : "hello@simbacasa.com";
  if (!to) return { blocker: "The staging support inbox is missing." };
  if (!accountEmailDeliveryAvailable(to)) {
    return { blocker: "Account email delivery is unavailable for the support inbox." };
  }
  return { to };
}

export function supportNotificationBlocker() {
  return supportNotificationConfig().blocker;
}

export async function notifySupport(kind: "contact" | "report", id: number | string) {
  const { to } = supportNotificationConfig();
  if (!to) return;
  const label = kind === "report" ? "report" : "contact request";
  if (!await sendAccountEmail(`support:${kind}:${id}`, to, `New SimbaCasa ${label}`,
    `A new ${label} is available in HQ under Support & Reports. Reference: ${id}.`)) return;
  if (kind === "contact") await getDb().update(supportRequests).set({ notifiedAt: new Date() }).where(eq(supportRequests.id, String(id)));
  else await getDb().update(reports).set({ notifiedAt: new Date() }).where(eq(reports.id, Number(id)));
}

export async function retrySupportNotifications() {
  if (supportNotificationBlocker()) return;
  const db = getDb();
  const dispatch = alias(billingEmailDispatches, "support_dispatch");
  const ready = or(isNull(dispatch.key), billingDispatchReady(dispatch, new Date()));
  const [contacts, pendingReports] = await Promise.all([
    db.select({ id: supportRequests.id }).from(supportRequests)
      .leftJoin(dispatch, eq(dispatch.key, dbSql`'support:contact:' || ${supportRequests.id}::text`))
      .where(and(isNull(supportRequests.notifiedAt), ready)).orderBy(supportRequests.createdAt).limit(20),
    db.select({ id: reports.id }).from(reports)
      .leftJoin(dispatch, eq(dispatch.key, dbSql`'support:report:' || ${reports.id}::text`))
      .where(and(eq(reports.notificationQueued, true), isNull(reports.notifiedAt), ready)).orderBy(reports.createdAt).limit(20),
  ]);
  for (const { id } of contacts) await notifySupport("contact", id);
  for (const { id } of pendingReports) await notifySupport("report", id);
}
