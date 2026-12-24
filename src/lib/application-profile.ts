export const referralOptions = {
  friend: "A friend",
  telegram: "Telegram",
  social: "Social media",
  other: "Something else",
} as const;

export type ReferralSource = keyof typeof referralOptions;

export const applicationQuestions = {
  home: "What does home mean to you?",
  sharing: "What's a memorable experience you've had sharing a home?",
  community: "What do you appreciate about being part of a community?",
} as const;

export const applicationQuestionKeys = ["home", "sharing", "community"] as const;
export type ApplicationQuestion = typeof applicationQuestionKeys[number];

export function isApplicationQuestion(input: unknown): input is ApplicationQuestion {
  return applicationQuestionKeys.some(question => question === input);
}

export const applicationIntroduction = {
  heading: "Behind every home is a person.",
  trust: "SimbaCasa is built on trust and the simple idea that sharing our homes brings us closer together.",
  welcome: "Before welcoming you into the community, we'd love to get to know you a little.",
  review: "Every application is reviewed individually.",
};

export type ApplicationProfile = {
  question?: ApplicationQuestion;
  legacyMotivation?: string;
  referralSource?: ReferralSource;
  motivation: string;
  // Null records an explicit choice to continue without a link.
  socialUrl: string | null;
};

export const APPLICATION_MOTIVATION_MAX = 600;

export function saveApplicationAnswer(profile: ApplicationProfile | null, motivation: string, question?: ApplicationQuestion): ApplicationProfile {
  if (!question && profile?.question) return profile;
  const legacyMotivation = profile?.legacyMotivation || (question && !profile?.question ? profile?.motivation : undefined);
  return {
    ...profile,
    ...(question ? { question } : {}),
    ...(legacyMotivation ? { legacyMotivation } : {}),
    motivation,
    socialUrl: profile?.socialUrl ?? null,
  };
}
