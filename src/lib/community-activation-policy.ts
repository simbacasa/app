import type { User } from "@/db/schema";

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

export function inFreeLaunch(date: Date, purpose: "joining" | "publishing", env: Record<string, string | undefined> = process.env): boolean {
  const flag = purpose === "joining" ? "MEMBERSHIP_FREE_JOINING" : "MEMBERSHIP_FREE_PUBLISHING";
  if (env[flag] !== "true") return false;
  const start = env.MEMBERSHIP_LAUNCH_START;
  const end = env.MEMBERSHIP_LAUNCH_END;
  const timezone = env.MEMBERSHIP_LAUNCH_TIMEZONE;
  if (!start || !end || !timezone || !/^\d{4}-\d{2}-\d{2}$/.test(start) || !/^\d{4}-\d{2}-\d{2}$/.test(end)) return false;
  const startTime = Date.parse(start);
  const endTime = Date.parse(end);
  if (endTime - startTime !== 42 * 86_400_000 || new Date(startTime).toISOString().slice(0, 10) !== start
    || new Date(endTime).toISOString().slice(0, 10) !== end) return false;
  try {
    const parts = new Intl.DateTimeFormat("en", { timeZone: timezone, year: "numeric", month: "2-digit", day: "2-digit" })
      .formatToParts(date);
    const get = (type: Intl.DateTimeFormatPartTypes) => parts.find(part => part.type === type)?.value;
    const day = `${get("year")}-${get("month")}-${get("day")}`;
    return day >= start && day < end;
  } catch {
    return false;
  }
}

/** Persist a waiver on submission. Older completed applications may need it recovered from their submission timestamp. */
export function launchWaiverAt(user: Pick<User, "communityLaunchWaivedAt" | "joinRequestedAt">,
  env: Record<string, string | undefined> = process.env): Date | null {
  return user.communityLaunchWaivedAt
    ?? (user.joinRequestedAt && inFreeLaunch(user.joinRequestedAt, "joining", env) ? user.joinRequestedAt : null);
}
