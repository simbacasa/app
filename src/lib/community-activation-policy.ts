import type { User } from "@/db/schema";
import { todayInBerlin } from "./dates";
import { chargingStartDay } from "./publishing-rights";

export const JOINING_CENTS = 500;
export const MAX_JOINING_CENTS = 100_000;

/** A voluntary contribution is zero or a whole-euro amount within the checkout limit. */
export function parseJoiningAmount(value: unknown): number | null {
  const text = typeof value === "string" ? value.trim() : "";
  if (!/^\d+$/.test(text)) return null;
  const cents = Number(text) * 100;
  return cents <= MAX_JOINING_CENTS ? cents : null;
}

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
 * The free launch is everything before CHARGING_STARTS, a Berlin date: publishing
 * is free until then. Joining is independent of this date. With no date
 * (or a malformed one), the free publishing period does not apply.
 */
export function inFreeLaunch(date: Date, env: Record<string, string | undefined> = process.env): boolean {
  try {
    const start = chargingStartDay(env);
    return start !== null && todayInBerlin(date) < start;
  } catch {
    return false;
  }
}
