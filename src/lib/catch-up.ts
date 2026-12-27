import { sql } from "drizzle-orm";
import { getServiceDb } from "@/db";
import { sendWaitingConfirmationEmails } from "./account-email";
import { sendWaitingReadyToJoinEmails, sendWaitingTelegramPosts } from "./bot";

/** Leaves room for the request itself within a route's maxDuration of 180 seconds. */
const BUDGET_MS = 120_000;
const VISIT_INTERVAL_MS = 60_000;
let lastVisit = 0;

/** Emails go before anything slow, because someone is waiting to join. */
export async function sendWaitingEmails(deadline = Date.now() + BUDGET_MS) {
  return await sendWaitingConfirmationEmails(deadline) + await sendWaitingReadyToJoinEmails(deadline);
}

/**
 * Send what Telegram or the email provider put off during a rush. Runs after the response, one at a
 * time across all servers. The daily job picks up whatever is still left.
 */
export async function catchUp() {
  try {
    const deadline = Date.now() + BUDGET_MS;
    await getServiceDb().transaction(async tx => {
      const [lock] = await tx.execute<{ locked: boolean }>(sql`SELECT pg_try_advisory_xact_lock(hashtext('catch-up')) AS locked`);
      if (!lock?.locked) return;
      await sendWaitingEmails(deadline);
      await sendWaitingTelegramPosts(deadline);
    });
  } catch (error) {
    console.warn("Could not send what was waiting:", error instanceof Error ? error.message : error);
  }
}

/** The same on an ordinary page visit, at most once a minute per server. */
export async function catchUpOnVisit(now = Date.now()) {
  if (now - lastVisit < VISIT_INTERVAL_MS) return;
  lastVisit = now;
  await catchUp();
}
