import { currentUser, isMember } from "@/lib/session";
import { HeaderBar, type HeaderViewer } from "@/components/v3/header-frame";

/**
 * V3 header. Petrol on brand pages, off-white on product pages (decided in
 * the client, from the path). Links map to existing routes only.
 */
export async function SiteHeader() {
  const user = await currentUser().catch(() => null);
  const member = user ? isMember(user) : false;
  const viewer: HeaderViewer = {
    signedIn: !!user,
    isAdmin: !!user?.isAdmin,
    isMember: member,
    notice: user && !member
      ? user.memberStatus === "rejected" ? "rejected" : user.joinRequestedAt ? "waiting" : "ask"
      : null,
  };
  return <HeaderBar viewer={viewer} />;
}
