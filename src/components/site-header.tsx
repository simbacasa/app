import { cookies } from "next/headers";
import { currentUser, isMember } from "@/lib/session";
import { NUDGE_DISMISSED_COOKIE } from "@/components/v3/header-frame";
import { HeaderBar, type HeaderViewer } from "@/components/v3/header-frame";
import { idPhotoCutoff } from "@/lib/id-check-policy";
import { onboardingReady } from "@/lib/onboarding-progress";
import { BottomNav } from "@/components/v6/bottom-nav";

/**
 * V6 header (light masthead) and, for signed-in phones, the bottom bar.
 * Links map to existing routes only.
 */
export async function SiteHeader() {
  const user = await currentUser().catch(() => null);
  const member = user ? isMember(user) : false;
  const missingPhoto = !user?.image;
  const missingAnswer = !Object.values(user?.profileAnswers ?? {}).some((answer) => answer?.trim());
  // The profile nudge is optional: once dismissed it stays away for 30 days.
  const nudgeDismissed = (await cookies()).get(NUDGE_DISMISSED_COOKIE)?.value === "1";
  const profileSuggestion = user && !nudgeDismissed && onboardingReady(user) && (missingPhoto || missingAnswer)
    ? missingPhoto && missingAnswer ? "both" : missingPhoto ? "photo" : "answer"
    : null;
  const viewer: HeaderViewer = {
    signedIn: !!user,
    isMember: member,
    notice: user && !user.isBanned
      ? user.memberStatus === "rejected" ? "rejected"
        : ((user.idCheckStatus === "submitted" && (user.idSubmittedAt ?? user.updatedAt) > idPhotoCutoff())
          || (user.memberStatus === "pending" && !user.invitedById && user.joinRequestedAt)) ? "application-review"
        : profileSuggestion ? "profile-suggestion" : null
      : null,
    profileSuggestion,
  };
  return (
    <>
      <HeaderBar viewer={viewer} />
      <BottomNav signedIn={!!user} />
    </>
  );
}
