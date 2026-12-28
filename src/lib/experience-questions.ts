/** The optional questions for the SimbaCasa team only, by who answers them. The order matches `reviews.answers`. */
export const experienceQuestions = {
  host: ["Was your home treated with care?", "Were your agreements respected?", "Was communication easy and reliable?", "Was your home left in good condition?"],
  guest: ["Did the home match its description?", "Did you feel welcome?", "Was communication easy and reliable?", "Were the arrangements fair and transparent?"],
} as const;

export const experienceAnswerLabels = { yes: "Yes", partly: "Partly", no: "No" } as const;
export type ExperienceAnswer = keyof typeof experienceAnswerLabels;

/** What a "No" can be about. Only the SimbaCasa team reads it, as a concern about the stay. */
export const concernTopics = {
  home: { host: "How my home was treated", guest: "The home wasn’t as described" },
  money: { host: "Money or agreements", guest: "Money or agreements" },
  behaviour: { host: "Behaviour", guest: "Behaviour" },
  safety: { host: "I didn’t feel safe", guest: "I didn’t feel safe" },
  other: { host: "Something else", guest: "Something else" },
} as const;
export type ConcernTopic = keyof typeof concernTopics;
/** Leaves room for the topics in a concern, which holds 1000 characters. */
export const CONCERN_DETAILS_MAX = 800;

export const REPLY_MAX = 500;
export const SIDE_MAX = 1000;

/** Why HQ removes a reported review. `told` is what both members read. "I see it differently" isn't one: that's what the reply is for. */
export const reviewRemovalReasons = {
  fake: { hq: "Fake, or the stay never happened", told: "it isn’t about a stay that took place" },
  insulting: { hq: "Insulting or threatening", told: "it contains insults or threats" },
  discriminatory: { hq: "Discriminatory", told: "it is discriminatory" },
  private: { hq: "Reveals private details", told: "it reveals private details" },
  pressure: { hq: "Used as pressure", told: "it was used to put someone under pressure" },
} as const;
export type ReviewRemovalReason = keyof typeof reviewRemovalReasons;
