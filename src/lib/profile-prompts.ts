export const profilePrompts = {
  perfectSunday: "What would a perfect Sunday look like for you?",
  essentialItem: "What’s the one item you couldn’t live without in your living space?",
  homeSuperpower: "What’s your superpower that you apply at home?",
  homeName: "What name do you / would you give your home?",
  littleJoy: "What’s something small that makes your day 100x better?",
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
export const PROFILE_ANSWER_MAX = 300;

export const NUDGE_DISMISSED_COOKIE = "sc_profile_nudge_dismissed";
