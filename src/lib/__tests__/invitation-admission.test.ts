import { beforeEach, expect, it, vi } from "vitest";
import type { User } from "@/db/schema";
import { findInviter } from "../invites";
import { telegramCommunityStatus } from "../telegram-community";
import { checkCommunityAccess } from "../onboarding";

const { update } = vi.hoisted(() => ({ update: vi.fn() }));
vi.mock("@/db", () => ({ getDb: () => ({ update }) }));
vi.mock("../telegram-community", () => ({ telegramCommunityStatus: vi.fn() }));
vi.mock("../invites", () => ({ findInviter: vi.fn() }));

const applicant = {
  id: "applicant", memberStatus: "pending", isBanned: false, telegramId: 123,
  invitedById: null, communityEntrySource: null, joinRequestedAt: null, onboardingProfileAt: null,
  communityActivationRequired: true, communityActivatedAt: null,
} as User;

beforeEach(() => vi.resetAllMocks());

it("denies an outside account and never persists admission for a bad link", async () => {
  vi.mocked(telegramCommunityStatus).mockResolvedValue("outside");
  vi.mocked(findInviter).mockResolvedValue(null);
  expect(await checkCommunityAccess(applicant)).toMatchObject({ ok: false });
  expect(await checkCommunityAccess(applicant, "revoked")).toMatchObject({ ok: false });
  expect(update).not.toHaveBeenCalled();
});

it("attributes two admissions from the same personal link without setting approval or activation", async () => {
  vi.mocked(findInviter).mockResolvedValue({ id: "inviter", name: "Synthetic inviter", image: null, isBanned: false, memberStatus: "member" });
  const set = vi.fn().mockReturnValue({ where: () => ({ returning: async () => [{ id: "saved" }] }) });
  update.mockReturnValue({ set });
  for (const id of ["applicant", "another-applicant"]) {
    expect(await checkCommunityAccess({ ...applicant, id }, "shared")).toEqual({ ok: true });
  }
  expect(findInviter).toHaveBeenCalledTimes(2);
  expect(set).toHaveBeenCalledTimes(2);
  expect(telegramCommunityStatus).not.toHaveBeenCalled();
  for (const [changes] of set.mock.calls) {
    expect(changes).toMatchObject({ communityEntrySource: expect.anything(), invitedById: expect.anything() });
    expect(Object.keys(changes).sort()).toEqual(["communityEntrySource", "invitedById", "updatedAt"]);
  }
});

it("preserves legitimate resumes and activated accounts while denying rejected users", async () => {
  expect(await checkCommunityAccess({ ...applicant, communityEntrySource: "telegram" })).toEqual({ ok: true });
  expect(await checkCommunityAccess({ ...applicant, communityEntrySource: "invitation", invitedById: "inviter" })).toEqual({ ok: true });
  expect(await checkCommunityAccess({ ...applicant, memberStatus: "member", communityActivatedAt: new Date() })).toEqual({ ok: true });
  expect(await checkCommunityAccess({ ...applicant, memberStatus: "rejected", invitedById: "inviter" })).toMatchObject({ ok: false });
  expect(update).not.toHaveBeenCalled();
});

it("admits a confirmed group member and keeps a technical failure retryable", async () => {
  vi.mocked(telegramCommunityStatus).mockResolvedValueOnce("unavailable").mockResolvedValueOnce("member");
  expect(await checkCommunityAccess(applicant)).toMatchObject({ ok: false, code: "telegram-unavailable" });
  expect(update).not.toHaveBeenCalled();
  const set = vi.fn().mockReturnValue({ where: () => ({ returning: async () => [{ id: "saved" }] }) });
  update.mockReturnValue({ set });
  expect(await checkCommunityAccess(applicant)).toEqual({ ok: true });
  expect(Object.keys(set.mock.calls[0][0]).sort()).toEqual(["communityEntrySource", "updatedAt"]);
});
