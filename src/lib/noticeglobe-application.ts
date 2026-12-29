import type { User } from "@/db/schema";
import { eligibleForActivation } from "./community-activation-policy";
import { accountEmailNeeded, hasAcceptedOnboarding, canResumeApplication } from "./onboarding-progress";

type Applicant = Parameters<typeof eligibleForActivation>[0] & Pick<User,
  "onboardingProfileAt" | "houseRulesAcceptedAt" | "onboardingCompletedAt" | "accountEmailRequired" | "communityLaunchWaivedAt" | "invitedById" | "applicationFollowupRequestedAt" | "applicationFollowupAnsweredAt"
> & Partial<Pick<User, "applicationProfile">>;

export type NoticeGlobeApplicationAction = { message: string; label: string; href: string };

export const applicationWaitingCopy = {
  en: {
    heading: "We’re getting to know you.",
    message: "We've received your application. Someone from our team will personally review it and get back to you.",
  },
  de: {
    heading: "Mach es dir gemütlich.",
    message: "Deine Bewerbung ist bei uns. Sobald wir sie geprüft haben, melden wir uns bei dir auf Telegram.",
  },
};

export function communityEntryAction(
  viewer: Applicant | null, locale: "en" | "de", application: NoticeGlobeApplicationAction | null,
): NoticeGlobeApplicationAction | null {
  if (viewer?.isBanned || viewer?.memberStatus === "rejected") return null;
  if (application) return application;
  const de = locale === "de";
  return {
    message: "",
    label: viewer ? (de ? "Zugang zur Community prüfen" : "Check whether you can join") : (de ? "Anmelden" : "Sign in"),
    href: `${viewer ? "/join" : "/sign-in"}${de ? "?lang=de" : ""}`,
  };
}

export function noticeGlobeCityApplication(
  viewer: Applicant | null, locale: "en" | "de", invitation: NoticeGlobeApplicationAction | null,
): (NoticeGlobeApplicationAction & { heading?: string }) | null {
  const action = communityEntryAction(viewer, locale, invitation ?? noticeGlobeApplicationAction(viewer, locale));
  if (!action) return null;
  if (viewer?.joinRequestedAt && awaitingManualReview(viewer) && !needsNewIdPhotos(viewer)
    && !(viewer.memberStatus === "pending" && viewer.applicationFollowupRequestedAt && !viewer.applicationFollowupAnsweredAt)) {
    return { ...action, ...applicationWaitingCopy[locale] };
  }
  if (invitation || (viewer?.memberStatus === "pending" && viewer.invitedById
    && !viewer.joinRequestedAt && !viewer.onboardingProfileAt && !viewer.houseRulesAcceptedAt)) {
    return { ...action, message: locale === "de" ? "Deine Einladung wartet auf dich." : "Your invitation is waiting." };
  }
  return action;
}

/** The team couldn't confirm their identity, so the next step is theirs again. */
export function needsNewIdPhotos(viewer: Pick<User, "memberStatus" | "idCheckStatus">) {
  return viewer.memberStatus === "pending" && viewer.idCheckStatus === "rejected";
}

function awaitingManualReview(viewer: Applicant) {
  return viewer.memberStatus === "pending"
    || (viewer.communityActivationRequired && !viewer.communityApprovedAt && !viewer.communityActivatedAt);
}

export function noticeGlobeApplicationAction(viewer: Applicant | null, locale: "en" | "de", verifiedInvite?: string): NoticeGlobeApplicationAction | null {
  const de = locale === "de";
  const action = (path: string, message: [string, string], label: [string, string]) => ({
    message: message[de ? 1 : 0], label: label[de ? 1 : 0], href: de ? `${path}?lang=de` : path,
  });
  if (viewer?.memberStatus === "rejected" || viewer?.isBanned) return null;
  if (viewer?.memberStatus === "pending" && viewer.applicationFollowupRequestedAt && !viewer.applicationFollowupAnsweredAt) {
    return action("/join", ["We have a follow-up question about your application.", "Wir haben eine Rückfrage zu deiner Bewerbung."],
      ["Answer our question", "Antragsstatus ansehen"]);
  }
  if (viewer && needsNewIdPhotos(viewer) && canResumeApplication(viewer) && hasAcceptedOnboarding(viewer)) {
    return action("/verify", ["We couldn’t confirm your identity from the last photos. You can send new ones.",
      "Wir konnten deine Identität anhand der letzten Fotos nicht bestätigen. Du kannst neue Fotos senden."],
      ["Send new photos", "Neue Fotos senden"]);
  }
  if (viewer?.joinRequestedAt && awaitingManualReview(viewer)) {
    return action("/join", ["Your application is with us. We'll be in touch on Telegram once we've reviewed it.",
      "Deine Bewerbung ist bei uns. Sobald wir sie geprüft haben, melden wir uns bei dir auf Telegram."],
      ["View application status", "Antragsstatus ansehen"]);
  }
  if (viewer?.memberStatus === "member") {
    if (eligibleForActivation(viewer)) {
      return action("/join/activate", ["Your application is approved. You can now activate your account.", "Dein Antrag wurde angenommen. Jetzt kannst du dein Konto aktivieren."],
        ["Activate your account", "Konto aktivieren"]);
    }
    if (hasAcceptedOnboarding(viewer) && viewer.idCheckStatus !== "verified") {
      return viewer.idCheckStatus === "submitted"
        ? action("/verify", ["We're reviewing your identity check.", "Wir prüfen gerade deine Identität."], ["Check my verification", "Stand der Prüfung ansehen"])
        : action("/verify", ["Confirm your identity to continue.", "Bestätige deine Identität, um weiterzumachen."],
          ["Verify my identity", "Identität bestätigen"]);
    }
    if (hasAcceptedOnboarding(viewer) && accountEmailNeeded(viewer)) {
      return action("/account-email", ["Confirm your email address to continue.", "Bestätige deine E-Mail-Adresse, um weiterzumachen."], ["Confirm my email", "E-Mail-Adresse bestätigen"]);
    }
    return action("/join", ["Finish setting up your account.", "Schließ die Einrichtung deines Kontos ab."],
      ["Complete my profile", "Profil vervollständigen"]);
  }
  if ((!viewer || !canResumeApplication(viewer)) && !verifiedInvite) return null;
  const joinPath = verifiedInvite ? `/join/${encodeURIComponent(verifiedInvite)}` : "/join";
  if (viewer && hasAcceptedOnboarding(viewer) && viewer.idCheckStatus === "none") {
    return action(joinPath, ["Your ID check is next. Then your application is on its way to us.", "Du bist deinem neuen Zuhause ein Stück näher."], ["Continue application", "Antrag fortsetzen"]);
  }
  // The application saves every answer, so someone may be in the middle of it.
  if (viewer?.onboardingProfileAt || viewer?.houseRulesAcceptedAt || viewer?.applicationProfile?.draft?.step) {
    return action(joinPath, ["You’ve already started your application. Pick up where you left off.", "Du bist deinem neuen Zuhause ein Stück näher."], ["Continue application", "Antrag fortsetzen"]);
  }
  return action(joinPath, ["Tell us a little about yourself and apply to join.", "Jede Begegnung fängt irgendwo an."], ["Apply to join", "Teil der Community werden"]);
}
