import { describe, expect, it } from "vitest";
import { cityArtwork } from "@/components/noticeglobe/city-registry";
import { communityEntryAction, noticeGlobeCityApplication, noticeGlobeApplicationAction } from "../noticeglobe-application";

describe("public NoticeGlobe", () => {
  it("does not offer an application action to signed-out visitors in either language", () => {
    expect(noticeGlobeApplicationAction(null, "en")).toBeNull();
    expect(noticeGlobeApplicationAction(null, "de")).toBeNull();
  });

  it("offers sign-in on both entry surfaces without an invitation", () => {
    expect(communityEntryAction(null, "en", null)).toMatchObject({ label: "Sign in", href: "/sign-in" });
    expect(noticeGlobeCityApplication(null, "de", null)).toMatchObject({ label: "Anmelden", href: "/sign-in?lang=de" });
    const invitation = noticeGlobeApplicationAction(null, "en", "valid-code");
    expect(communityEntryAction(null, "en", invitation))
      .toMatchObject({ label: "Apply to join", href: "/join/valid-code" });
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
    const telegram = { ...invited, invitedById: null, communityEntrySource: "telegram" } as const;
    expect(noticeGlobeApplicationAction(telegram, "en")).toMatchObject({ label: "Apply to join", href: "/join" });
    const unconfirmed = { ...telegram, communityEntrySource: null };
    expect(noticeGlobeApplicationAction(unconfirmed, "en")).toBeNull();
    expect(noticeGlobeCityApplication(unconfirmed, "en", null))
      .toMatchObject({ label: "Check whether you can join", href: "/join" });
    expect(communityEntryAction({ ...unconfirmed, isBanned: true }, "en", null)).toBeNull();
    expect(noticeGlobeApplicationAction(null, "de", "valid-code"))
      .toMatchObject({ label: "Teil der Community werden", href: "/join/valid-code?lang=de" });
    expect(noticeGlobeCityApplication(invited, "en", null)).toMatchObject({
      message: "Your invitation is waiting.", href: "/join",
    });
    expect(noticeGlobeCityApplication({ ...invited, joinRequestedAt: at }, "en", null)).toMatchObject({
      heading: "We’re getting to know you.", href: "/join",
      message: "We've received your application. Someone from our team will personally review it and get back to you.",
    });
    expect(noticeGlobeApplicationAction(invited, "en")).toMatchObject({ label: "Apply to join" });
    expect(noticeGlobeApplicationAction({ ...invited, onboardingProfileAt: at }, "en"))
      .toMatchObject({ label: "Continue application" });
    expect(noticeGlobeApplicationAction({ ...invited, applicationProfile: { motivation: "", socialUrl: null,
      draft: { step: 2, motivation: "To meet people", answers: {}, email: "", socialUrl: "" } } }, "en"))
      .toMatchObject({ label: "Continue application", message: "You’ve already started your application. Pick up where you left off." });
    expect(noticeGlobeApplicationAction({ ...invited, onboardingProfileAt: at, houseRulesAcceptedAt: at }, "en"))
      .toMatchObject({ label: "Continue application", message: "Your ID check is next. Then your application is on its way to us." });
    expect(noticeGlobeApplicationAction({ ...invited, joinRequestedAt: at }, "en"))
      .toMatchObject({ label: "View application status" });
    expect(noticeGlobeApplicationAction({ ...invited, memberStatus: "member", joinRequestedAt: at, idCheckStatus: "verified" }, "en"))
      .toMatchObject({ label: "View application status", href: "/join",
        message: "Your application is with us. We'll be in touch on Telegram once we've reviewed it." });
    expect(noticeGlobeApplicationAction({ ...invited, joinRequestedAt: at, applicationFollowupRequestedAt: at }, "en"))
      .toMatchObject({ label: "Answer our question", message: "We have a follow-up question about your application." });
    expect(noticeGlobeApplicationAction({ ...invited, memberStatus: "member", joinRequestedAt: at,
      onboardingProfileAt: at, houseRulesAcceptedAt: at, communityApprovedAt: at }, "en"))
      .toMatchObject({ label: "Verify my identity" });
    expect(noticeGlobeApplicationAction({ ...invited, memberStatus: "member", joinRequestedAt: at,
      communityApprovedAt: at, accountEmailVerifiedAt: at, idCheckStatus: "verified" }, "de"))
      .toMatchObject({ label: "Konto aktivieren" });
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
