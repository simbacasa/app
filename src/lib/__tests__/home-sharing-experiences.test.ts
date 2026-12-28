import { expect, it } from "vitest";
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

it("accepts a negative recommendation without requiring a reflection", () => {
  expect(experienceReview.safeParse({ answers: ["yes", "partly", "no", "yes"], recommendation: "no", body: "" }).success).toBe(true);
  expect(experienceReview.safeParse({ answers: ["yes"], recommendation: "absolutely", body: "" }).success).toBe(false);
});


it("requires the reviewer to confirm the stay before submitting", () => {
  const review = { answers: ["yes", "partly", "no", "yes"], recommendation: "maybe", body: "" };
  expect(confirmedExperienceReview.safeParse(review).success).toBe(false);
  expect(confirmedExperienceReview.safeParse({ ...review, stayHappened: false }).success).toBe(false);
  expect(confirmedExperienceReview.safeParse({ ...review, stayHappened: true }).success).toBe(true);
});
