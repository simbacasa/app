import { describe, expect, it } from "vitest";
import { applicationNotice } from "@/components/application-notice";
import type { User } from "@/db/schema";
import { noticeGlobeApplicationAction, noticeGlobeCityApplication } from "@/lib/noticeglobe-application";

const now = new Date();
const applicant = (idCheckStatus: User["idCheckStatus"]) => ({
  memberStatus: "pending", idCheckStatus, invitedById: "host", joinRequestedAt: now, onboardingProfileAt: now, houseRulesAcceptedAt: now,
  isBanned: false, communityActivationRequired: true,
}) as User;

describe("an applicant whose ID photos were declined", () => {
  it("is asked for new ones instead of being told to wait", () => {
    const viewer = applicant("rejected");
    expect(noticeGlobeApplicationAction(viewer, "en")).toMatchObject({ href: "/verify", label: "Send new photos" });
    expect(noticeGlobeCityApplication(viewer, "en", null)?.message).toContain("You can send new ones");
    expect(applicationNotice(viewer)).toBeNull();
  });

  it("waits again once new ones are sent", () => {
    const viewer = applicant("submitted");
    expect(noticeGlobeApplicationAction(viewer, "en")?.label).toBe("View application status");
    expect(applicationNotice(viewer)).toBe("application-review");
  });
});
