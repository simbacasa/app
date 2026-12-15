import { communityActivationPending } from "./community-activation-policy";
/**
 * Who sees what (Ezequiel, 9 Dec 2026). Three levels, nothing more:
 *
 *  - Not signed in: public basics on the Noticeboard, Explore and post details.
 *  - Signed in with Telegram: whole posts (photos, description, note,
 *    approximate location), but not who posted them, and no contact.
 *  - Approved member (or admin): names and photos of the people too, and
 *    getting in touch.
 *
 * The street address and Telegram handles never show on a post, at any level.
 * Why so few levels: docs/DECISIONS.md.
 */
import { redirect } from "next/navigation";
import { awaitingMarketplaceAdmission } from "./onboarding-progress";
import type { User } from "@/db/schema";

type Viewer = Pick<User, "memberStatus" | "isAdmin" | "isBanned"> & Parameters<typeof communityActivationPending>[0] | null;

/** Approved members and admins see who posted what. */
export function canSeeNames(viewer: Viewer): boolean {
  return Boolean(viewer && !viewer.isBanned && !communityActivationPending(viewer) && (viewer.memberStatus === "member" || viewer.isAdmin));
}

/** A person shown on a post, minus who they are, for viewers who can't see names. */
export function withoutIdentity<T extends { name: string | null; image: string | null }>(person: T): T {
  return { ...person, name: null, image: null };
}

/** Pages with posts: send anyone not signed in to Telegram sign-in, then back here. */
export function requireSignedIn(viewer: unknown, path: string): void {
  if (!viewer) redirect(`/sign-in?${new URLSearchParams({ next: path })}`);
}

export function requireMarketplaceAdmission(viewer: User, path: string): void {
  if (awaitingMarketplaceAdmission(viewer)) {
    redirect(`/join?${new URLSearchParams({ next: path })}`);
  }
}
