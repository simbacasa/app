import { afterAll, beforeAll, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { users } from "@/db/schema";
import { createUser, hasTestDatabase, testSql } from "@/test/db-fixtures";
import { communityApplicationSchema, saveCommunityApplicationDraft, submitCommunityApplication } from "../community-application";

const confirmed = "itest_application_confirmed_email";
const unconfirmed = "itest_application_new_email";
const journeyUser = "itest_application_journey";
const confirmedEmail = "application-confirmed@example.com";
const sql = hasTestDatabase ? testSql() : null;

beforeAll(async () => {
  if (!sql) return;
  await createUser(sql, confirmed);
  await createUser(sql, unconfirmed);
  await createUser(sql, journeyUser);
  await sql`UPDATE users SET member_status = 'pending', community_entry_source = 'invitation', onboarding_profile_at = NULL, house_rules_accepted_at = NULL, id_check_status = 'none' WHERE id = ${journeyUser}`;
  await sql`UPDATE users SET account_email = ${confirmedEmail}, account_email_verified_at = now() WHERE id = ${confirmed}`;
});

afterAll(async () => {
  if (!sql) return;
  await sql`DELETE FROM users WHERE id IN (${confirmed}, ${unconfirmed}, ${journeyUser})`;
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

it.skipIf(!hasTestDatabase)("resumes a private draft and puts only the chosen answer on the profile", async () => {
  const draft = { step: 4, motivation: "Sharing homes when I travel.", prompt: "homeName" as const,
    answers: { homeName: "The reading room", littleJoy: "Tea" }, email: "private-journey@example.com", socialUrl: "" };
  expect(await saveCommunityApplicationDraft(await account(journeyUser), null, draft)).toBe(true);
  const resumed = await account(journeyUser);
  expect(resumed.applicationProfile?.draft).toEqual(draft);
  expect(resumed.onboardingProfileAt).toBeNull();
  expect(await sql!`SELECT 1 FROM account_email_challenges WHERE user_id = ${journeyUser}`).toHaveLength(0);
  const result = await submitCommunityApplication(resumed, {
    ...application(draft.email), motivation: draft.motivation,
    socialUrl: "https://example.com/private-application-profile",
    littleThing: { prompt: draft.prompt, answer: draft.answers.homeName },
  });
  expect(result.status).toBe("submitted");
  const saved = await account(journeyUser);
  expect(saved.applicationProfile).toMatchObject({
    motivation: draft.motivation, littleThing: { prompt: draft.prompt, answer: draft.answers.homeName },
    socialUrl: "https://example.com/private-application-profile",
  });
  expect(saved.applicationProfile?.draft).toBeUndefined();
  expect(saved.profileAnswers).toEqual({ ...resumed.profileAnswers, homeName: draft.answers.homeName });
  expect(saved.socialUrl).toBe(resumed.socialUrl);
  expect(await saveCommunityApplicationDraft(saved, null, draft)).toBe(false);
});
