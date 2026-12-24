import { describe, expect, it } from "vitest";
import { completeApplicationJourney, applicationQuestions, isApplicationQuestion, saveApplicationAnswer } from "../application-profile";
import { applicationJourneyDraftSchema, communityApplicationSchema, littleThingSchema } from "../community-application";

const legacy = { referralSource: "friend", motivation: "An earlier answer", socialUrl: null } as const;

describe("private application answers", () => {
  it("keeps historical answers readable when a new question is selected", () => {
    expect(saveApplicationAnswer(legacy, "A place to feel at ease.", "home")).toEqual({
      ...legacy, question: "home", motivation: "A place to feel at ease.", legacyMotivation: legacy.motivation,
    });
  });

  it("keeps question and answer paired if an older client submits without a question", () => {
    const saved = saveApplicationAnswer(legacy, "Small acts of care.", "community");
    expect(saveApplicationAnswer(saved, "An old client’s answer")).toEqual(saved);
    expect(isApplicationQuestion(saved.question)).toBe(true);
    expect(applicationQuestions.community).toBe("What do you appreciate about being part of a community?");
  });

  it("accepts a short answer, rejects a blank or unknown question, and reads the legacy shape", () => {
    const input = { email: "fixture@example.com", code: null, accepted: true, motivation: "Home." };
    expect(communityApplicationSchema.safeParse({ ...input, question: "home" }).success).toBe(true);
    expect(communityApplicationSchema.safeParse({ ...input, question: "unknown" }).success).toBe(false);
    expect(communityApplicationSchema.safeParse({ ...input, motivation: " " }).success).toBe(false);
    expect(communityApplicationSchema.safeParse(input).success).toBe(true);
  });
});

it("uses canonical prompts, retains the historical answer and discards unselected draft answers", () => {
  const draft = applicationJourneyDraftSchema.parse({ step: 3, motivation: "", prompt: "littleJoy", email: "", socialUrl: "",
    answers: { littleJoy: "Tea", homeName: "The reading room" } });
  const selected = littleThingSchema.parse({ prompt: "littleJoy", answer: " Tea " });
  expect(littleThingSchema.safeParse({ prompt: "littleJoy", answer: "x".repeat(201) }).success).toBe(false);
  expect(littleThingSchema.safeParse({ prompt: "other", answer: "Tea" }).success).toBe(false);
  expect(completeApplicationJourney({ motivation: "Historical answer", question: "home", socialUrl: null, draft }, "Sharing homes", selected))
    .toEqual({ motivation: "Sharing homes", socialUrl: null, littleThing: selected,
      previousQuestionAnswer: { question: "home", answer: "Historical answer" } });
});
