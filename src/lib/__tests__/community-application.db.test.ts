import { afterAll, beforeAll, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { users } from "@/db/schema";
import { createUser, hasTestDatabase, testSql } from "@/test/db-fixtures";
import { communityApplicationSchema, submitCommunityApplication } from "../community-application";

const confirmed = "itest_application_confirmed_email";
const unconfirmed = "itest_application_new_email";
const confirmedEmail = "application-confirmed@example.com";
const sql = hasTestDatabase ? testSql() : null;

beforeAll(async () => {
  if (!sql) return;
  await createUser(sql, confirmed);
  await createUser(sql, unconfirmed);
  await sql`UPDATE users SET account_email = ${confirmedEmail}, account_email_verified_at = now() WHERE id = ${confirmed}`;
});

afterAll(async () => {
  if (!sql) return;
  await sql`DELETE FROM users WHERE id IN (${confirmed}, ${unconfirmed})`;
  await sql.end();
});

const application = (email: string) => communityApplicationSchema.parse({
  motivation: "Testing the application step.", email, socialUrl: null, accepted: true, code: null,
});

async function account(id: string) {
  const [user] = await getDb().select().from(users).where(eq(users.id, id));
  return user;
}

it.skipIf(!hasTestDatabase)("keeps a confirmed address when the application sends another one", async () => {
  const historical = { motivation: "A historical introduction.", socialUrl: null };
  await sql!`UPDATE users SET application_profile = ${JSON.stringify(historical)}::jsonb WHERE id = ${confirmed}`;
  const result = await submitCommunityApplication(await account(confirmed), {
    ...application("someone-else@example.com"), question: "home",
  });
  expect(result.status).toBe("submitted");
  if (result.status !== "submitted") return;
  expect(result.delivery.status).toBe("verified");
  const saved = await account(confirmed);
  expect(saved.accountEmail).toBe(confirmedEmail);
  expect(saved.applicationProfile).toMatchObject({
    question: "home", motivation: "Testing the application step.", legacyMotivation: historical.motivation,
  });
  expect(saved.accountEmailVerifiedAt).toBeTruthy();
  expect(await sql!`SELECT 1 FROM account_email_challenges WHERE user_id = ${confirmed}`).toHaveLength(0);
});

it.skipIf(!hasTestDatabase)("reports an occupied email without advancing the application", async () => {
  const before = await account(unconfirmed);
  const result = await submitCommunityApplication(before, application(confirmedEmail));

  expect(result.status).toBe("email-unavailable");
  expect((await account(unconfirmed)).onboardingProfileAt).toEqual(before.onboardingProfileAt);
  expect(await sql!`SELECT 1 FROM account_email_challenges WHERE user_id = ${unconfirmed}`).toHaveLength(0);
});

it.skipIf(!hasTestDatabase)("sends a confirmation link when the account has no confirmed address yet", async () => {
  const result = await submitCommunityApplication(await account(unconfirmed), application("application-new@example.com"));
  expect(result.status).toBe("submitted");
  if (result.status !== "submitted") return;
  expect(result.delivery.status).toBe("send");
});
