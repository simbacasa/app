import { awaitingMarketplaceAdmission } from "@/lib/onboarding-progress";
import { cache } from "react";
import { currentUser, isMember } from "@/lib/session";
import { HeaderBar, type HeaderViewer } from "@/components/v3/header-frame";
import { BottomNav } from "@/components/v6/bottom-nav";

const getChromeUser = cache(() => currentUser().catch(() => null));
export async function SiteHeader() {
  const user = await getChromeUser();
  const member = user ? isMember(user) : false;
  const viewer: HeaderViewer = {
    signedIn: !!user,
    isMember: member,
    notice: user && !user.isBanned
      ? user.memberStatus === "rejected" ? "rejected"
        : (user.idCheckStatus === "submitted"
          || (user.memberStatus === "pending" && !user.invitedById && user.joinRequestedAt)) ? "application-review"
        : null
      : null,
  };
  return <HeaderBar viewer={viewer} />;
}

export async function SiteTaskbar() {
  const user = await getChromeUser();
  return user?.onboardingCompletedAt && !user.isBanned && !awaitingMarketplaceAdmission(user) ? <div className="app-taskbar"><BottomNav /></div> : null;
}
