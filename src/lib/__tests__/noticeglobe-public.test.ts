import { describe, expect, it } from "vitest";
import { cityArtwork } from "@/components/noticeglobe/city-registry";
import { canSeeNoticeGlobeCounts, noticeGlobeApplicationAction } from "../noticeglobe-application";

describe("public NoticeGlobe", () => {
  it("does not offer an application action to signed-out visitors in either language", () => {
    expect(noticeGlobeApplicationAction(null, "en")).toBeNull();
    expect(noticeGlobeApplicationAction(null, "de")).toBeNull();
  });

  it("links verified invitations and preserves the action for returning applicants", () => {
    const invited = {
      memberStatus: "pending", isBanned: false, joinRequestedAt: null, idCheckStatus: "none",
      onboardingProfileAt: null, houseRulesAcceptedAt: null, onboardingCompletedAt: null,
      invitedById: "member", communityEntrySource: "invitation", communityApprovedAt: null,
      communityActivatedAt: null, communityActivationRequired: true, communityLaunchWaivedAt: null,
      accountEmailRequired: false, accountEmailVerifiedAt: null,
      applicationFollowupRequestedAt: null, applicationFollowupAnsweredAt: null,
    } as const;
    const at = new Date();
    expect(noticeGlobeApplicationAction(null, "de", "valid-code"))
      .toMatchObject({ label: "Teil der Community werden", href: "/join/valid-code?lang=de" });
    expect(noticeGlobeApplicationAction(invited, "en")).toMatchObject({ label: "Join the community" });
    expect(noticeGlobeApplicationAction({ ...invited, onboardingProfileAt: at }, "en"))
      .toMatchObject({ label: "Continue application" });
    expect(noticeGlobeApplicationAction({ ...invited, joinRequestedAt: at }, "en"))
      .toMatchObject({ label: "View application status" });
    expect(noticeGlobeApplicationAction({ ...invited, memberStatus: "member", joinRequestedAt: at, idCheckStatus: "verified" }, "en"))
      .toMatchObject({ label: "View application status", href: "/join",
        message: "Your application is with us. We'll be in touch on Telegram once we've reviewed it." });
    expect(noticeGlobeApplicationAction({ ...invited, joinRequestedAt: at, applicationFollowupRequestedAt: at }, "en"))
      .toMatchObject({ label: "View application status", message: "We have a follow-up question about your application." });
    expect(noticeGlobeApplicationAction({ ...invited, memberStatus: "member", joinRequestedAt: at,
      onboardingProfileAt: at, houseRulesAcceptedAt: at, communityApprovedAt: at }, "en"))
      .toMatchObject({ label: "Verify my identity" });
    expect(noticeGlobeApplicationAction({ ...invited, memberStatus: "member", joinRequestedAt: at,
      communityApprovedAt: at, accountEmailVerifiedAt: at, idCheckStatus: "verified" }, "de"))
      .toMatchObject({ label: "Konto aktivieren" });
  });

  it("requires a recorded submission before revealing counters, including for a signed-in applicant", () => {
    const pending = { joinRequestedAt: null, memberStatus: "pending", isBanned: false } as const;
    expect(canSeeNoticeGlobeCounts(null)).toBe(false);
    expect(canSeeNoticeGlobeCounts(pending)).toBe(false);
    const submitted = { ...pending, joinRequestedAt: new Date() };
    expect(canSeeNoticeGlobeCounts(submitted)).toBe(true);
    expect(canSeeNoticeGlobeCounts({ ...submitted, memberStatus: "member" })).toBe(true);
    expect(canSeeNoticeGlobeCounts({ ...submitted, memberStatus: "rejected" })).toBe(false);
    expect(canSeeNoticeGlobeCounts({ ...submitted, isBanned: true })).toBe(false);
  });

  it("resolves specific, regional and stable generic scenery without reusing landmarks in another city", () => {
    expect(cityArtwork("Paris", "FR", 48.86, 2.35)).toMatchObject({ art: "Paris", landmark: true, zone: "Europe/Paris" });
    expect(cityArtwork("Lyon", "FR", 45.76, 4.84)).toMatchObject({ art: "Paris", landmark: false });
    const first = cityArtwork("Porto", "PT", 41.16, -8.63);
    expect(first).toMatchObject({ art: "Porto", landmark: true });
    expect(cityArtwork("PORTO", "pt", 41.16, -8.63)).toEqual(first);
    const fallback = cityArtwork("Braga", "PT", 41.55, -8.42);
    expect(fallback).toMatchObject({ art: "generic", landmark: false });
    expect(fallback.seed).not.toBe(first.seed);
  });
});
