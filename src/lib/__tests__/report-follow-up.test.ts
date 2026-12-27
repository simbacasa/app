import { expect, it } from "vitest";
import { addToReport } from "../report-follow-up";

const now = new Date("2026-12-27T12:00:00Z");

it("adds something new and keeps the more serious category", () => {
  const first = { category: "outdated" as const, reason: "" };
  const second = addToReport(first, { category: "scam", details: "Wants money first" }, "offer", now)!;
  expect(second).toEqual({
    category: "scam",
    reason: "First reported as: Already taken, or the owner doesn’t reply\n\nReported again on 27 December 2026:\nScam or fake listing\nWants money first",
  });
  expect(addToReport(second, { category: "scam", details: "Wants money first" }, "offer", now)).toBeNull();
  expect(addToReport(second, { category: "outdated", details: "" }, "offer", now)).toBeNull();
  expect(addToReport(second, { category: "unfair_price", details: "" }, "offer", now)).toMatchObject({ category: "scam", reason: expect.stringContaining("Unfair price") });
});

it("ignores a repeat that says nothing new", () => {
  expect(addToReport({ category: "scam", reason: "" }, { category: "scam", details: "" }, "offer", now)).toBeNull();
  expect(addToReport({ category: null, reason: "Rude messages" }, { category: null, details: "Rude messages" }, undefined, now)).toBeNull();
  expect(addToReport({ category: null, reason: "Rude messages" }, { category: null, details: "Threats" }, undefined, now)?.reason)
    .toBe("Rude messages\n\nReported again on 27 December 2026:\nThreats");
});
