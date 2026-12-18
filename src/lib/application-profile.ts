export const referralOptions = {
  friend: "A friend",
  telegram: "Telegram",
  social: "Social media",
  other: "Something else",
} as const;

export type ReferralSource = keyof typeof referralOptions;

export type ApplicationProfile = {
  referralSource?: ReferralSource;
  motivation: string;
  // Null records an explicit choice to continue without a link.
  socialUrl: string | null;
};

export const APPLICATION_MOTIVATION_MAX = 600;
