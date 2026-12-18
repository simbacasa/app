export const profilePrompts = {
  perfectSunday: "What does your perfect Sunday look like?",
  feelsLikeHome: "What makes a place feel like home to you?",
  homeSuperpower: "What's your little superpower?",
  homeName: "What would you name your home?",
  littleJoy: "What's a small thing that always makes you happy?",
} as const;

export type ProfilePromptKey = keyof typeof profilePrompts;
export const profilePromptKeys = Object.keys(profilePrompts) as ProfilePromptKey[];
// Keep the retired question distinct from the new question about feeling at home.
export const storedProfilePromptKeys = [...profilePromptKeys, "essentialItem"] as const;
export type ProfileAnswers = Partial<Record<(typeof storedProfilePromptKeys)[number], string>>;
export const PROFILE_ANSWER_MAX = 300;

const germanPrompts: Record<ProfilePromptKey, string> = {
  perfectSunday: "Wie sieht dein perfekter Sonntag aus?",
  feelsLikeHome: "Was macht einen Ort für dich zu einem Zuhause?",
  homeSuperpower: "Was ist deine kleine Superkraft?",
  homeName: "Wie würdest du dein Zuhause nennen?",
  littleJoy: "Welche Kleinigkeit macht dich immer glücklich?",
};

export function profileQuestionCopy(german: boolean) {
  return german
    ? { title: "Lerne mich kennen", intro: "Such dir die Fragen aus, die du gerne beantworten möchtest.", prompts: germanPrompts }
    : { title: "Get to know me", intro: "Pick any questions you feel like answering.", prompts: profilePrompts };
}
