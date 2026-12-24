import { describe, expect, it } from "vitest";
import { applicationQuestions, isApplicationQuestion, saveApplicationAnswer } from "../application-profile";
import { communityApplicationSchema } from "../community-application";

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
