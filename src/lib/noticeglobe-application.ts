import type { User } from "@/db/schema";
import { eligibleForActivation } from "./community-activation-policy";
import { accountEmailNeeded, hasAcceptedOnboarding, hasApplicationInvitation } from "./onboarding-progress";

type Applicant = Parameters<typeof eligibleForActivation>[0] & Pick<User,
  "onboardingProfileAt" | "houseRulesAcceptedAt" | "onboardingCompletedAt" | "accountEmailRequired" | "communityLaunchWaivedAt" | "invitedById"
>;

export type NoticeGlobeApplicationAction = { message: string; label: string; href: string };

export function canSeeNoticeGlobeCounts(viewer: Pick<User, "joinRequestedAt" | "memberStatus" | "isBanned"> | null): boolean {
  return Boolean(viewer?.joinRequestedAt && !viewer.isBanned && viewer.memberStatus !== "rejected");
}

export function noticeGlobeApplicationAction(viewer: Applicant | null, locale: "en" | "de", verifiedInvite?: string): NoticeGlobeApplicationAction | null {
  const de = locale === "de";
  const action = (path: string, message: [string, string], label: [string, string]) => ({
    message: message[de ? 1 : 0], label: label[de ? 1 : 0], href: de ? `${path}?lang=de` : path,
  });
  if (viewer?.memberStatus === "rejected" || viewer?.isBanned) return null;
  if (viewer?.memberStatus === "member") {
    if (eligibleForActivation(viewer) && !viewer.communityLaunchWaivedAt) {
      return action("/join/activate", ["Your application is approved. You can now activate your account.", "Dein Antrag wurde angenommen. Jetzt kannst du dein Konto aktivieren."],
        ["Activate my account", "Konto aktivieren"]);
    }
    if (hasAcceptedOnboarding(viewer) && viewer.idCheckStatus !== "verified") {
      return viewer.idCheckStatus === "submitted"
        ? action("/verify", ["We're reviewing your identity check.", "Wir prüfen gerade deine Identität."], ["Check my verification", "Stand der Prüfung ansehen"])
        : action("/verify", ["Your application is approved. Confirm your identity to continue.", "Dein Antrag wurde angenommen. Bestätige jetzt deine Identität."],
          ["Verify my identity", "Identität bestätigen"]);
    }
    if (hasAcceptedOnboarding(viewer) && accountEmailNeeded(viewer)) {
      return action("/account-email", ["Confirm your email address to continue.", "Bestätige deine E-Mail-Adresse, um weiterzumachen."], ["Confirm my email", "E-Mail-Adresse bestätigen"]);
    }
    return action("/join", ["Your application is approved. Finish setting up your account.", "Dein Antrag wurde angenommen. Schließ jetzt die Einrichtung deines Kontos ab."],
      ["Complete my profile", "Profil vervollständigen"]);
  }
  if (viewer?.joinRequestedAt) {
    return action("/join", ["You're one step closer to home.", "Du bist einem neuen Zuhause einen Schritt näher."], ["View Application Status", "Antragsstatus ansehen"]);
  }
  if ((!viewer || !hasApplicationInvitation(viewer)) && !verifiedInvite) return null;
  const joinPath = verifiedInvite ? `/join/${encodeURIComponent(verifiedInvite)}` : "/join";
  if (viewer?.onboardingProfileAt || viewer?.houseRulesAcceptedAt) {
    return action(joinPath, ["You're a little closer to home.", "Du bist deinem neuen Zuhause ein Stück näher."], ["Continue application", "Antrag fortsetzen"]);
  }
  return action(joinPath, ["Every connection starts somewhere.", "Jede Begegnung fängt irgendwo an."], ["Join the community", "Teil der Community werden"]);
}
