import { afterAll, beforeAll, expect, it, vi } from "vitest";
import { eq, inArray } from "drizzle-orm";
import { getDb, getSql } from "@/db";
import { users } from "@/db/schema";
import { findInviter, hideInvitationHistoryEntry, invitationHistory, personalInviteCode, setPersonalInvitationsDisabled } from "../invites";
import { sendInvitationNotices } from "../invitation-notices";
import { botCall } from "../telegram-api";
import { acceptHouseRules, checkCommunityAccess, saveOnboardingProfile } from "../onboarding";

vi.mock("../telegram-api", async (importOriginal) => ({
  ...await importOriginal<typeof import("../telegram-api")>(),
  isBotConfigured: () => true,
  botCall: vi.fn(),
}));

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
    ...(id === owner ? { telegramId: 987123456, idCheckStatus: "verified" as const, communityActivationRequired: false, accountEmailRequired: false, botDmStatus: "ok" as const } : {}),
  })));
});

afterAll(async () => {
  if (!enabled) return;
  await getDb().delete(users).where(inArray(users.id, ids));
  await getSql().end({ timeout: 2 });
});

it.skipIf(!enabled)("rejects an uninvited draft at the server and accepts an eligible invite", async () => {
  const [fresh] = await getDb().select().from(users).where(eq(users.id, a));
  const draft = { ...fresh, onboardingProfileAt: new Date(), communityEntrySource: null };
  expect(await checkCommunityAccess(fresh)).toMatchObject({ ok: false });
  expect(await checkCommunityAccess(draft)).toMatchObject({ ok: false });
  expect(await checkCommunityAccess(draft, "not-a-live-invite")).toMatchObject({ ok: false });
  expect(await acceptHouseRules(draft, null)).toMatchObject({ ok: false });
  expect(await checkCommunityAccess(draft, "itestLegacy1")).toEqual({ ok: true });
  const [redeemed] = await getDb().select().from(users).where(eq(users.id, a));
  expect(redeemed).toMatchObject({ invitedById: owner, communityEntrySource: "invitation", houseRulesAcceptedAt: null });
});

it.skipIf(!enabled)("attributes two registrations to the same personal link and preserves access requirements", async () => {
  await getDb().update(users).set({ invitedById: null, communityEntrySource: null }).where(eq(users.id, a));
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
  expect(await invitationHistory(owner)).toHaveLength(0);
  const rotated = await personalInviteCode(owner, true);
  expect(rotated).not.toBe(code);
  expect(await findInviter(code!)).toBeNull();
  expect(await saveOnboardingProfile(saved[0], null, profile)).toEqual({ ok: true });
  await getDb().update(users).set({ memberStatus: "rejected" }).where(eq(users.id, b));
  expect(await sendInvitationNotices()).toMatchObject({ sent: 0 });
  expect(await invitationHistory(owner)).toEqual([]);

  const earlier = new Date(Date.now() - 3000);
  const later = new Date(Date.now() - 1000);
  await getDb().update(users).set({ memberStatus: "member", idCheckStatus: "verified", onboardingCompletedAt: earlier, communityActivatedAt: earlier, accountEmailVerifiedAt: earlier })
    .where(eq(users.id, a));
  await getDb().update(users).set({ memberStatus: "member", idCheckStatus: "verified", onboardingCompletedAt: later, communityActivatedAt: later, accountEmailVerifiedAt: later })
    .where(eq(users.id, b));
  expect((await invitationHistory(owner)).map(member => member.id)).toEqual([b, a]);
  const [visible] = await invitationHistory(owner);
  expect(Object.keys(visible).sort()).toEqual(["id", "image", "joinedAt", "name"]);
  expect(await invitationHistory(a)).toEqual([]);
  expect(await sendInvitationNotices()).toMatchObject({ sent: 2 });
  expect(await sendInvitationNotices()).toMatchObject({ sent: 0 });
  expect(botCall).toHaveBeenCalledTimes(2);
  expect(botCall).toHaveBeenCalledWith("sendMessage", expect.objectContaining({
    chat_id: 987123456, text: "<b>A little news from your pride! 🦁</b>\n\nThere's an update on one of your invitations.",
  }));
  expect(JSON.stringify(vi.mocked(botCall).mock.calls)).not.toContain("Test member");

  await setPersonalInvitationsDisabled(owner, true);
  expect(await findInviter(rotated!)).toBeNull();
  expect(await personalInviteCode(owner, true)).toBeNull();
  expect(await invitationHistory(owner)).toHaveLength(2);
  await setPersonalInvitationsDisabled(owner, false);
  expect(await personalInviteCode(owner)).not.toBe(rotated);
  expect(await findInviter(rotated!)).toBeNull();
  await getDb().update(users).set({ isBanned: true }).where(eq(users.id, owner));
  expect(await invitationHistory(owner)).toEqual([]);
  await getDb().update(users).set({ isBanned: false }).where(eq(users.id, owner));
  await hideInvitationHistoryEntry(a);
  expect((await invitationHistory(owner)).map(member => member.id)).toEqual([b]);
  await getDb().delete(users).where(eq(users.id, b));
  expect(await invitationHistory(owner)).toEqual([]);
  expect(await sendInvitationNotices()).toMatchObject({ sent: 0 });
});

it.skipIf(!enabled)("records confirmed Telegram admission independently from personal invitation attribution", async () => {
  const [applicant] = await getDb().insert(users).values({
    id: b, email: b + "@test.invalid", name: b, memberStatus: "pending", telegramId: 456123789,
  }).returning();
  vi.stubEnv("TELEGRAM_GROUP_ID", "-987654321");
  vi.mocked(botCall).mockReset();
  vi.mocked(botCall).mockResolvedValueOnce({ id: 33 }).mockResolvedValueOnce({ status: "administrator" })
    .mockResolvedValueOnce({ status: "member" });
  try {
    expect(await checkCommunityAccess(applicant, "invalid-invitation")).toMatchObject({ ok: false });
    expect(await checkCommunityAccess(applicant)).toEqual({ ok: true });
    const [saved] = await getDb().select().from(users).where(eq(users.id, b));
    expect(saved).toMatchObject({ invitedById: null, communityEntrySource: "telegram", memberStatus: "pending", idCheckStatus: "none" });
    expect(saved.joinRequestedAt).toBeNull();
    expect(await checkCommunityAccess(saved)).toEqual({ ok: true });
    const [member] = await getDb().select().from(users).where(eq(users.id, owner));
    expect(await checkCommunityAccess(member)).toEqual({ ok: true });
    expect(await checkCommunityAccess({ ...saved, memberStatus: "rejected" })).toMatchObject({ ok: false });
  } finally {
    vi.unstubAllEnvs();
  }
});
