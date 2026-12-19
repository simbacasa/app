import type { User } from "@/db/schema";
import { todayInBerlin } from "./dates";
import { chargingStartDay } from "./publishing-rights";

export const JOINING_CENTS = 500;

type Activation = Partial<Pick<User, "communityActivationRequired" | "communityActivatedAt" | "communityEntrySource">>;
type Approval = Pick<User, "isBanned" | "memberStatus" | "idCheckStatus" | "accountEmailVerifiedAt"
  | "communityEntrySource" | "communityApprovedAt" | "communityActivationRequired"
  | "communityActivatedAt" | "joinRequestedAt">;

export function communityActivationPending(user: Activation): boolean {
  return user.communityActivationRequired === true && !user.communityActivatedAt;
}

export function eligibleForActivation(user: Approval): boolean {
  return communityActivationPending(user) && !user.isBanned && user.memberStatus === "member"
    && user.idCheckStatus === "verified" && Boolean(user.accountEmailVerifiedAt
      && user.communityEntrySource && user.communityApprovedAt && user.joinRequestedAt);
}

/**
 * The free launch is everything before CHARGING_STARTS, a Berlin date: joining
 * and publishing are free until then and paid from that day on. With no date
 * (or a malformed one), nothing is free.
 */
export function inFreeLaunch(date: Date, env: Record<string, string | undefined> = process.env): boolean {
  try {
    const start = chargingStartDay(env);
    return start !== null && todayInBerlin(date) < start;
  } catch {
    return false;
  }
}

/** Persist a waiver on submission. Older completed applications may need it recovered from their submission timestamp. */
export function launchWaiverAt(user: Pick<User, "communityLaunchWaivedAt" | "joinRequestedAt">,
  env: Record<string, string | undefined> = process.env): Date | null {
  return user.communityLaunchWaivedAt
    ?? (user.joinRequestedAt && inFreeLaunch(user.joinRequestedAt, env) ? user.joinRequestedAt : null);
}
