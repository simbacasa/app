import { afterAll, beforeAll, expect, it } from "vitest";
import { inArray } from "drizzle-orm";
import { getDb, getSql } from "@/db";
import { users } from "@/db/schema";
import { findInviter, invitationHistory, personalInviteCode, setPersonalInvitationsDisabled } from "../invites";
import { saveOnboardingProfile } from "../onboarding";

const owner = "itest_invitation_owner";
const a = "itest_invitation_a";
const b = "itest_invitation_b";
const ids = [owner, a, b];
const enabled = Boolean(process.env.TEST_DATABASE_URL);
const profile = { name: "Test member", application: { motivation: "Find a home", socialUrl: null } };

beforeAll(async () => {
  if (!enabled) return;
  await getDb().delete(users).where(inArray(users.id, ids));
  await getDb().insert(users).values(ids.map(id => ({
    id, email: id + "@test.invalid", name: id,
    memberStatus: id === owner ? "member" as const : "pending" as const,
    inviteCode: id === owner ? "itestLegacy1" : null,
  })));
});

afterAll(async () => {
  if (!enabled) return;
  await getDb().delete(users).where(inArray(users.id, ids));
  await getSql().end({ timeout: 2 });
});

it.skipIf(!enabled)("attributes two registrations to the same personal link and preserves access requirements", async () => {
  const code = await personalInviteCode(owner);
  expect(code).toBe("itestLegacy1");
  const applicants = await getDb().select().from(users).where(inArray(users.id, [a, b]));
  expect(await findInviter(code!)).toMatchObject({ id: owner });
  expect(await invitationHistory(owner)).toHaveLength(0);
  expect(applicants).toHaveLength(2);
  for (const applicant of applicants) {
    expect(await saveOnboardingProfile(applicant, code, profile)).toEqual({ ok: true });
  }
  const saved = await getDb().select().from(users).where(inArray(users.id, [a, b]));
  for (const applicant of saved) expect(applicant).toMatchObject({ invitedById: owner, memberStatus: "pending", idCheckStatus: "none" });
  expect(await findInviter(code!)).toMatchObject({ id: owner });
  expect(await invitationHistory(owner)).toHaveLength(2);
  const rotated = await personalInviteCode(owner, true);
  expect(rotated).not.toBe(code);
  expect(await findInviter(code!)).toBeNull();
  expect(await saveOnboardingProfile(saved[0], null, profile)).toEqual({ ok: true });
  await setPersonalInvitationsDisabled(owner, true);
  expect(await findInviter(rotated!)).toBeNull();
  expect(await personalInviteCode(owner, true)).toBeNull();
  expect(await invitationHistory(owner)).toHaveLength(2);
  await setPersonalInvitationsDisabled(owner, false);
  expect(await personalInviteCode(owner)).not.toBe(rotated);
  expect(await findInviter(rotated!)).toBeNull();
});
