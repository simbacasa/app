import { describe, expect, it } from "vitest";
import { onboardingReturnPath, publishingReturnPath } from "../onboarding-return";

describe("onboarding return path", () => {
  it("preserves listing and prefilled post destinations", () => {
    expect(onboardingReturnPath("/listing/42")).toBe("/listing/42");
    expect(onboardingReturnPath("/requests/new?city=Lisbon&guests=2")).toBe("/requests/new?city=Lisbon&guests=2");
  });

  it("rejects off-site links, loops and a generic home fallback", () => {
    for (const path of ["/", "//example.com", "/\\example.com", "/x/..//example.com", "/join", "/verify?next=/listing/42", "/api/logout"]) {
      expect(onboardingReturnPath(path)).toBeNull();
    }
  });
});

it("only resumes the original offers and searches, including their prefill", () => {
  expect(publishingReturnPath("/new?city=Berlin")).toBe("/new?city=Berlin");
  expect(publishingReturnPath("/requests/new?city=Lisbon&guests=2")).toBe("/requests/new?city=Lisbon&guests=2");
  expect(publishingReturnPath("/new/other")).toBeNull();
  expect(publishingReturnPath("//example.com/new")).toBeNull();
});
