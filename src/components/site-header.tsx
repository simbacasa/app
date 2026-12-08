import { currentUser, isMember } from "@/lib/session";
import { HeaderBar, type HeaderViewer } from "@/components/v3/header-frame";
import { BottomNav } from "@/components/v6/bottom-nav";

/**
 * V6 header (light masthead) and, for signed-in phones, the bottom bar.
 * Links map to existing routes only.
 */
export async function SiteHeader() {
  const user = await currentUser().catch(() => null);
  const member = user ? isMember(user) : false;
  const viewer: HeaderViewer = {
    signedIn: !!user,
    isMember: member,
    notice: user && !user.isBanned
      ? user.memberStatus === "rejected" ? "rejected"
        : !user.onboardingCompletedAt || user.idCheckStatus !== "verified" ? "onboarding" : null
      : null,
  };
  return (
    <>
      <HeaderBar viewer={viewer} />
      {user && <BottomNav />}
    </>
  );
}
