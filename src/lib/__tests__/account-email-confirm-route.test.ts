import { beforeEach, describe, expect, it, vi } from "vitest";

const { currentUser, verifyAccountEmail } = vi.hoisted(() => ({
  currentUser: vi.fn(),
  verifyAccountEmail: vi.fn(),
}));
vi.mock("@/lib/session", () => ({ currentUser }));
vi.mock("@/lib/account-email", () => ({ verifyAccountEmail, pendingAccountEmail: async () => null }));
vi.mock("@/lib/bot", () => ({ onMemberApproved: vi.fn() }));

import { POST } from "@/app/api/account-email/confirm/route";

function confirmation() {
  return POST(new Request("https://simbacasa.test/api/account-email/confirm", {
    method: "POST",
    body: new URLSearchParams({ token: "synthetic" }),
  }));
}

describe("account email confirmation return", () => {
  beforeEach(() => {
    verifyAccountEmail.mockResolvedValue(true);
  });

  it("returns a submitted applicant to overall application status", async () => {
    currentUser.mockResolvedValue({
      memberStatus: "pending",
      joinRequestedAt: new Date(),
      accountEmailVerifiedAt: new Date(),
      idCheckStatus: "submitted",
    });
    expect((await confirmation()).headers.get("location")).toBe("/join?step=status");
  });

  it("keeps the existing return for active members", async () => {
    currentUser.mockResolvedValue({
      memberStatus: "member",
      accountEmailVerifiedAt: new Date(),
      onboardingCompletedAt: new Date(),
    });
    expect((await confirmation()).headers.get("location")).toBe("/profile");
  });
});
