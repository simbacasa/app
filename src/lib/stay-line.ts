type StayDates = { starts_on: number | null; ends_on: number | null }[];

/** Whether a stay is ahead, going on or over. Null while its dates aren't known. */
export function stayMoment(dates: StayDates, today: number) {
  if (!dates.length || dates.some(({ starts_on: start, ends_on: end }) => start === null && end === null)) return null;
  if (dates.every(({ ends_on: end }) => end !== null && end <= today)) return "past";
  return dates.every(({ starts_on: start }) => start !== null && start > today) ? "ahead" : "now";
}

/**
 * My Posts only shows stays that are ahead, going on or waiting for this member. All others are on their own profile.
 * `reviewDue`: they can still write their review. `datesFree`: they can put dates back online.
 */
export function isCurrentStay({ dates, cancelled, denied, reviewDue, datesFree }: {
  dates: StayDates; cancelled: boolean; denied: boolean; reviewDue: boolean; datesFree: boolean;
}, today: number) {
  if (reviewDue || datesFree) return true;
  const moment = cancelled || denied ? null : stayMoment(dates, today);
  return moment === "ahead" || moment === "now";
}

const lines = {
  en: {
    guest: { past: "You stayed with {name}", now: "You’re staying with {name}", ahead: "You’ll stay with {name}", unknown: "Your stay with {name}" },
    host: { past: "{name} stayed with you", now: "{name} is staying with you", ahead: "{name} will stay with you", unknown: "{name}’s stay with you" },
  },
  de: {
    guest: { past: "Du hast bei {name} gewohnt", now: "Du wohnst bei {name}", ahead: "Du wirst bei {name} wohnen", unknown: "Dein Aufenthalt bei {name}" },
    host: { past: "{name} hat bei dir gewohnt", now: "{name} wohnt bei dir", ahead: "{name} wird bei dir wohnen", unknown: "Aufenthalt bei dir: {name}" },
  },
};

/** Who stayed with whom, in one line. */
export function stayLine({ name, asHost, moment, locale = "en" }: {
  name: string; asHost: boolean; moment: ReturnType<typeof stayMoment>; locale?: "en" | "de";
}) {
  return lines[locale][asHost ? "host" : "guest"][moment ?? "unknown"].replace("{name}", () => name);
}
