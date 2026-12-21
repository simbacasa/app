export const PROFILE_QUESTIONS_HEADING = "The little things";

export const profilePrompts = {
  perfectSunday: "My perfect Sunday...",
  essentialItem: "Something I couldn't live without at home...",
  homeSuperpower: "My household superpower...",
  homeName: "If my home had a name...",
  littleJoy: "A little thing that makes my day 100x better...",
} as const;

export type ProfilePromptKey = keyof typeof profilePrompts;
export const profilePromptsDe: Record<ProfilePromptKey, string> = {
  perfectSunday: "Wie sieht für dich ein perfekter Sonntag aus?",
  essentialItem: "Was darf in deinem Zuhause auf keinen Fall fehlen?",
  homeSuperpower: "Was ist deine Superkraft zu Hause?",
  homeName: "Welchen Namen hat oder hätte dein Zuhause?",
  littleJoy: "Welche Kleinigkeit macht deinen Tag viel schöner?",
};

export type ProfileAnswers = Partial<Record<ProfilePromptKey, string>>;
export const profilePromptKeys = Object.keys(profilePrompts) as ProfilePromptKey[];
export function answeredProfilePrompts(answers?: ProfileAnswers | null) {
  return profilePromptKeys.flatMap(key => {
    const answer = answers?.[key];
    return typeof answer === "string" && answer.trim() ? [{ key, answer }] : [];
  });
}

export const NUDGE_DISMISSED_COOKIE = "sc_profile_nudge_dismissed";
