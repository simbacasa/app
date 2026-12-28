import { expect, it } from "vitest";
import { againLabel } from "@/components/experience-breakdown";
import { withoutAuthor } from "../account-deletion";
import { confirmedExperienceReview, experienceReview, experienceWindow } from "../home-sharing-experiences";

const period = (id: number, end: number | null, cancelled = false) => ({
  id, starts_on: end === null ? null : end - 3, ends_on: end, cancelled_at: cancelled ? new Date() : null,
});

it("opens once after the last agreed period and closes after 14 days", () => {
  const periods = [period(1, 100), period(2, 110)];
  expect(experienceWindow(periods, 109)?.open).toBe(false);
  expect(experienceWindow(periods, 110)).toEqual({ end: 110, deadline: 124, open: true });
  expect(experienceWindow(periods, 123)?.open).toBe(true);
  expect(experienceWindow(periods, 124)?.open).toBe(false);
});

it("drops cancelled periods without hiding completed periods", () => {
  expect(experienceWindow([period(1, 100), period(2, 110, true)], 102)?.open).toBe(true);
  expect(experienceWindow([period(1, 100, true)], 110)).toBeNull();
  expect(experienceWindow([period(1, 100), period(2, null)], 110)).toBeNull();
});

it("asks for a few words with maybe and no, and leaves the team's questions optional", () => {
  const valid = (recommendation: string, body: string) =>
    experienceReview.safeParse({ answers: ["yes", null, null, null], recommendation, body }).success;
  expect(valid("absolutely", "")).toBe(true);
  for (const answer of ["maybe", "no"]) expect([valid(answer, " "), valid(answer, "Too loud for me.")]).toEqual([false, true]);
  expect(experienceReview.safeParse({ answers: ["yes"], recommendation: "absolutely", body: "" }).success).toBe(false);
});


it("requires the reviewer to confirm the stay before submitting", () => {
  const review = { answers: ["yes", "partly", "no", "yes"], recommendation: "maybe", body: "It was fine." };
  expect(confirmedExperienceReview.safeParse(review).success).toBe(false);
  expect(confirmedExperienceReview.safeParse({ ...review, stayHappened: false }).success).toBe(false);
  expect(confirmedExperienceReview.safeParse({ ...review, stayHappened: true }).success).toBe(true);
});

it("names the person and what they were in the stay", () => {
  expect(againLabel("absolutely", "Cleo", "host")).toBe("Would stay with Cleo again");
  expect(againLabel("no", "Finn", "guest")).toBe("Would not host Finn again");
  expect(againLabel("maybe", "you", "both")).toBe("Might share a home with you again");
});

it("takes the writer's name and contact details out of a former member's review", () => {
  expect(withoutAuthor("Cleo here. I will be back! @cleo_b, cleo@test.invalid. Love, cleo", "Cleo Berg", "@cleo_b"))
    .toBe("[name removed] here. I will be back! [handle removed], [email removed]. Love, [name removed]");
  expect(withoutAuthor("I will come back. Cleopatra slept here.", "Will Cleo", null)).toBe("I will come back. Cleopatra slept here.");
});
