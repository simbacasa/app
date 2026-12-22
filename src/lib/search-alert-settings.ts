import type { User } from "@/db/schema";
import { z } from "zod";
import { onboardingReady } from "./onboarding-progress";
import { matchNotificationModes, matchNotificationSelections, type MatchNotificationMode, selectedNotificationChannels, type MatchNotificationSelection } from "./match-notification-preference";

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
    telegramLinked: Boolean(user.telegramId),
  };
}

export const searchAlertPreference = z.object({
  mode: z.enum(matchNotificationModes),
  transport: z.enum(matchNotificationSelections).nullable(),
}).refine(value => (value.mode === "off") === (value.transport === null));

export function searchAlertPreferenceAllowed(user: User, mode?: MatchNotificationMode, transport?: MatchNotificationSelection | null) {
  if (!mode || mode === "off") return !transport;
  const channels = selectedNotificationChannels(transport);
  const available = searchAlertOptions(user);
  return Boolean(channels.length && onboardingReady(user) && channels.every(channel => available?.[channel]));
}

export function searchAlertFields(
  mode: MatchNotificationMode,
  transport: MatchNotificationSelection | null,
  now = Date.now(),
) {
  return {
    matchNotificationMode: searchAlertsEnabled() && transport ? mode : "off" as const,
    matchNotificationTransport: searchAlertsEnabled() && mode !== "off" ? transport : null,
    matchNotificationSince: searchAlertsEnabled() && mode !== "off" && transport ? now : null,
  };
}
