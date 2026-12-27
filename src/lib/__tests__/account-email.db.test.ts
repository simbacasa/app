import { afterAll, afterEach, beforeAll, expect, it, vi } from "vitest";
import { createUser, hasTestDatabase, testSql } from "@/test/db-fixtures";
import { accountEmailRefused, requestAccountEmail, sendAccountEmailLink, sendWaitingConfirmationEmails, verifyAccountEmail } from "../account-email";
import { onMemberApproved, sendWaitingReadyToJoinEmails } from "../bot";

const owner = "itest_account_email_owner";
const other = "itest_account_email_other";
const email = "account-test@example.com";
const sql = hasTestDatabase ? testSql() : null;

beforeAll(async () => {
  if (!sql) return;
  await createUser(sql, owner, { accountEmailRequired: true });
  await createUser(sql, other, { accountEmailRequired: true });
});

afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

/** A provider that refuses everything over its daily limit until told otherwise. */
function emailProvider() {
  vi.stubEnv("ZEPTOMAIL_SEND_TOKEN", "token");
  vi.stubEnv("NODE_ENV", "production");
  vi.stubEnv("VERCEL_ENV", "production");
  vi.stubEnv("APP_ENV", "");
  vi.stubEnv("TELEGRAM_BOT_TOKEN", "");
  const provider = { full: true, attempts: 0, sent: [] as { to: string; text: string }[] };
  vi.stubGlobal("fetch", async (_: string, init: RequestInit) => {
    provider.attempts++;
    if (provider.full) return Response.json({ error: { code: "TM_1", details: [{ code: "SMI_115" }] } }, { status: 429 });
    const body = JSON.parse(String(init.body));
    provider.sent.push({ to: body.to[0].email_address.address, text: body.textbody });
    return Response.json({ request_id: "synthetic" });
  });
  return provider;
}
const soon = () => Date.now() + 30_000;
const retryNow = () => sql!`UPDATE billing_email_dispatches SET retry_at = now() - interval '1 minute' WHERE state LIKE 'retry%'`;

afterAll(async () => {
  if (!sql) return;
  await sql`DELETE FROM users WHERE id IN (${owner}, ${other})`;
  await sql.end();
});

it.skipIf(!hasTestDatabase)("expires, resends and consumes a challenge once, then prevents a duplicate association", async () => {
  const challenge = await requestAccountEmail(owner, email);
  expect(challenge.status).toBe("send");
  if (challenge.status !== "send") return;
  expect((await requestAccountEmail(owner, email)).status).toBe("pending");
  await sql!`UPDATE account_email_challenges SET expires_at = now() - interval '1 minute', issued_at = now() - interval '25 hours' WHERE user_id = ${owner}`;
  expect(await verifyAccountEmail(challenge.token)).toBe(false);
  const resend = await requestAccountEmail(owner, email);
  expect(resend.status).toBe("send");
  if (resend.status !== "send") return;
  expect(await verifyAccountEmail(resend.token)).toBe(true);
  expect(await verifyAccountEmail(resend.token)).toBe(false);
  expect((await requestAccountEmail(other, email)).status).toBe("unavailable");
  const [account] = await sql!`SELECT account_email, account_email_verified_at FROM users WHERE id = ${owner}`;
  expect(account.account_email).toBe(email);
  expect(account.account_email_verified_at).toBeTruthy();
});

it.skipIf(!hasTestDatabase)("knows when the provider refused the latest confirmation email", async () => {
  const challenge = await requestAccountEmail(other, "refused@example.com");
  expect(challenge.status).toBe("send");
  expect(await accountEmailRefused(other)).toBeNull();
  await sql!`INSERT INTO billing_email_dispatches (key, state, attempted_at)
    SELECT 'verify-account:' || token_hash, 'retry-quota', now() FROM account_email_challenges WHERE user_id = ${other}`;
  expect(await accountEmailRefused(other)).toBe("waiting");
  await sql!`UPDATE billing_email_dispatches SET state = 'accepted'
    WHERE key IN (SELECT 'verify-account:' || token_hash FROM account_email_challenges WHERE user_id = ${other})`;
  expect(await accountEmailRefused(other)).toBeNull();
  await sql!`DELETE FROM billing_email_dispatches WHERE key IN
    (SELECT 'verify-account:' || token_hash FROM account_email_challenges WHERE user_id = ${other})`;
});

it.skipIf(!hasTestDatabase)("sends a refused confirmation email later, with a link that works", async () => {
  await sql!`DELETE FROM account_email_challenges WHERE user_id = ${other}`;
  const provider = emailProvider();
  const challenge = await requestAccountEmail(other, "later@example.com");
  if (challenge.status !== "send") throw new Error("expected a challenge");
  expect(await sendAccountEmailLink(challenge.email, challenge.token)).toBe(false);
  expect(await accountEmailRefused(other)).toBe("waiting");

  expect(await sendWaitingConfirmationEmails(soon())).toBe(0); // Not due yet.
  expect(provider.attempts).toBe(1);
  await retryNow();
  expect(await sendWaitingConfirmationEmails(soon())).toBe(0); // Still over the limit.
  expect(await accountEmailRefused(other)).toBe("waiting");

  provider.full = false;
  await retryNow();
  expect(await sendWaitingConfirmationEmails(soon())).toBe(1);
  expect(await sendWaitingConfirmationEmails(soon())).toBe(0);
  expect(provider.sent.map(email => email.to)).toEqual(["later@example.com"]);
  const token = /token=([\w-]{43})/.exec(provider.sent[0].text)![1];
  expect(await verifyAccountEmail(challenge.token)).toBe(false);
  expect(await verifyAccountEmail(token)).toBe(true);
  await sql!`DELETE FROM billing_email_dispatches WHERE key LIKE 'verify-account:%'`;
});

it.skipIf(!hasTestDatabase)("sends a refused ready-to-join email later, but not to someone who joined meanwhile", async () => {
  await sql!`UPDATE users SET member_status = 'member', id_check_status = 'verified', join_requested_at = now(),
    community_activation_required = true, community_approved_at = now(), community_entry_source = 'invitation',
    onboarding_profile_at = now(), house_rules_accepted_at = now(), account_email_verified_at = now(),
    account_email = id || '@example.com' WHERE id IN (${owner}, ${other})`;
  const provider = emailProvider();
  await onMemberApproved(owner);
  await onMemberApproved(other);
  expect(provider.attempts).toBe(2);
  await sql!`UPDATE users SET community_activated_at = now(), onboarding_completed_at = now() WHERE id = ${other}`;
  provider.full = false;
  await retryNow();
  expect(await sendWaitingReadyToJoinEmails(soon())).toBe(1);
  expect(await sendWaitingReadyToJoinEmails(soon())).toBe(0);
  expect(provider.sent.map(email => email.to)).toEqual([`${owner}@example.com`]);
  await sql!`DELETE FROM billing_email_dispatches WHERE key LIKE 'ready-to-join:%'`;
});
