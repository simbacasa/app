import { communityActivationPending } from "./community-activation-policy";
import { redirect } from "next/navigation";
import { awaitingMarketplaceAdmission, onboardingReady } from "./onboarding-progress";
import type { User } from "@/db/schema";

type Viewer = Pick<User, "memberStatus" | "isBanned"> & Parameters<typeof communityActivationPending>[0] | null;

/** Approved members see who posted what. */
export function canSeeNames(viewer: Viewer): boolean {
  return Boolean(viewer && !viewer.isBanned && !communityActivationPending(viewer) && viewer.memberStatus === "member");
}

/** A person shown on a post, minus who they are, for viewers who can't see names. */
export function withoutIdentity<T extends { name: string | null; image: string | null }>(person: T): T {
  return { ...person, name: null, image: null };
}

/** Pages with posts: send anyone not signed in to Telegram sign-in, then back here. */
export function requireSignedIn(viewer: unknown, path: string): void {
  if (!viewer) redirect(`/sign-in?${new URLSearchParams({ next: path })}`);
}

/** A suspended or removed member goes to the page that says what happened and how to reach us. */
export function requireNotBlocked(viewer: Pick<User, "isBanned">, path: string, de = false): void {
  if (viewer.isBanned) redirect(`/join?${new URLSearchParams({ next: path, ...(de ? { lang: "de" } : {}) })}`);
}

export function requireMarketplaceAdmission(viewer: User, path: string): void {
  if (awaitingMarketplaceAdmission(viewer)) {
    redirect(`/join?${new URLSearchParams({ next: path })}`);
  }
}

export function requireVerifiedMarketplace(viewer: User, path: string, de = false): void {
  if (!onboardingReady(viewer)) {
    const params = new URLSearchParams({ verifyPost: path });
    if (de) params.set("lang", "de");
    redirect(`/?${params}`);
  }
}
