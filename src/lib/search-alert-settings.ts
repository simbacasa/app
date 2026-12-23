import type { User } from "@/db/schema";
import { z } from "zod";
import { getDb } from "@/db";
import { hasActiveMembership, publishingNow } from "./publishing-rights";
import { onboardingReady } from "./onboarding-progress";
import { matchNotificationModes, matchNotificationSelections, type MatchNotificationMode, selectedNotificationChannels, type MatchNotificationSelection } from "./match-notification-preference";

/** Staging and production, as opposed to someone's own computer. */
export function searchAlertsHosted() {
  return Boolean(process.env.VERCEL_ENV);
}

/** Everyone sees the alert settings. Only paying members can use them (Ezequiel, 23 Dec 2026). */
export async function searchAlertOptions(user: User) {
  return {
    membership: await hasActiveMembership(getDb(), user.id, publishingNow()),
    email: Boolean(user.accountEmail && user.accountEmailVerifiedAt),
    telegram: Boolean(user.telegramId && user.botDmStatus === "ok"),
    telegramLinked: Boolean(user.telegramId),
  };
}

export const searchAlertPreference = z.object({
  mode: z.enum(matchNotificationModes),
  transport: z.enum(matchNotificationSelections).nullable(),
}).refine(value => (value.mode === "off") === (value.transport === null));

export async function searchAlertPreferenceAllowed(user: User, mode?: MatchNotificationMode, transport?: MatchNotificationSelection | null) {
  if (!mode || mode === "off") return !transport;
  const channels = selectedNotificationChannels(transport);
  const available = await searchAlertOptions(user);
  return Boolean(available.membership && channels.length && onboardingReady(user) && channels.every(channel => available[channel]));
}

export function searchAlertFields(
  mode: MatchNotificationMode,
  transport: MatchNotificationSelection | null,
  now = Date.now(),
) {
  return {
    matchNotificationMode: transport ? mode : "off" as const,
    matchNotificationTransport: mode !== "off" ? transport : null,
    matchNotificationSince: mode !== "off" && transport ? now : null,
  };
}
