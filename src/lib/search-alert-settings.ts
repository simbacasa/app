import type { User } from "@/db/schema";
import { z } from "zod";
import { onboardingReady } from "./onboarding-progress";
import { matchNotificationModes, matchNotificationTransports, type MatchNotificationMode, type MatchNotificationTransport } from "./match-notification-preference";

export function searchAlertsEnabled() {
  if (process.env.SEARCH_ALERTS_ENABLED !== "1" || process.env.VERCEL_ENV) return false;
  if (process.env.NODE_ENV === "test") return true;
  if (process.env.NODE_ENV !== "development" || ["production", "staging", "preview"].includes(process.env.APP_ENV ?? "")) return false;
  return [process.env.BETTER_AUTH_URL, process.env.DATABASE_URL].every(value => {
    try { return ["localhost", "127.0.0.1", "[::1]"].includes(new URL(value ?? "").hostname); }
    catch { return false; }
  });
}

export function searchAlertOptions(user: User) {
  if (!searchAlertsEnabled()) return undefined;
  return {
    email: Boolean(user.accountEmail && user.accountEmailVerifiedAt),
    telegram: Boolean(user.telegramId && user.botDmStatus === "ok"),
  };
}

export const searchAlertPreference = z.object({
  mode: z.enum(matchNotificationModes),
  transport: z.enum(matchNotificationTransports).nullable(),
}).refine(value => (value.mode === "off") === (value.transport === null));

export function searchAlertPreferenceAllowed(user: User, mode?: MatchNotificationMode, transport?: MatchNotificationTransport | null) {
  if (!mode || mode === "off") return !transport;
  return Boolean(transport && onboardingReady(user) && searchAlertOptions(user)?.[transport]);
}

export function searchAlertFields(
  mode: MatchNotificationMode,
  transport: MatchNotificationTransport | null,
  now = Date.now(),
) {
  return {
    matchNotificationMode: searchAlertsEnabled() && transport ? mode : "off" as const,
    matchNotificationTransport: searchAlertsEnabled() && mode !== "off" ? transport : null,
    matchNotificationSince: searchAlertsEnabled() && mode !== "off" && transport ? now : null,
  };
}
