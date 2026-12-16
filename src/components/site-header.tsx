import { applicationNotice } from "@/components/application-notice";
import { onboardingReady } from "@/lib/onboarding-progress";
import { cache } from "react";
import { currentUser } from "@/lib/session";
import { HeaderBar, type HeaderViewer } from "@/components/v3/header-frame";
import { BottomNav } from "@/components/v6/bottom-nav";

export const getChromeUser = cache(() => currentUser().catch(() => null));
export async function SiteHeader() {
  const user = await getChromeUser();
  const member = !!user && onboardingReady(user);
  const viewer: HeaderViewer = {
    signedIn: !!user,
    isMember: member,
    notice: applicationNotice(user),
  };
  return <HeaderBar viewer={viewer} />;
}

export async function SiteTaskbar() {
  const user = await getChromeUser();
  return user && onboardingReady(user) ? <div className="app-taskbar"><BottomNav /></div> : null;
}
