import { afterAll, beforeAll, expect, it } from "vitest";
import { createUser, hasTestDatabase, testSql } from "@/test/db-fixtures";
import { accountEmailRefused, requestAccountEmail, verifyAccountEmail } from "../account-email";

const owner = "itest_account_email_owner";
const other = "itest_account_email_other";
const email = "account-test@example.com";
const sql = hasTestDatabase ? testSql() : null;

beforeAll(async () => {
  if (!sql) return;
  await createUser(sql, owner, { accountEmailRequired: true });
  await createUser(sql, other, { accountEmailRequired: true });
});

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
  await sql!`UPDATE account_email_challenges SET expires_at = now() - interval '1 minute', issued_at = now() - interval '31 minutes' WHERE user_id = ${owner}`;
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
  expect(await accountEmailRefused(other)).toBe(false);
  await sql!`INSERT INTO billing_email_dispatches (key, state, attempted_at)
    SELECT 'verify-account:' || token_hash, 'retry-quota', now() FROM account_email_challenges WHERE user_id = ${other}`;
  expect(await accountEmailRefused(other)).toBe(true);
  await sql!`UPDATE billing_email_dispatches SET state = 'accepted'
    WHERE key IN (SELECT 'verify-account:' || token_hash FROM account_email_challenges WHERE user_id = ${other})`;
  expect(await accountEmailRefused(other)).toBe(false);
  await sql!`DELETE FROM billing_email_dispatches WHERE key IN
    (SELECT 'verify-account:' || token_hash FROM account_email_challenges WHERE user_id = ${other})`;
});
