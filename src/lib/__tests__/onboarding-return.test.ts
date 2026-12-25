import { describe, expect, it } from "vitest";
import { onboardingReturnPath, publishingReturnPath, verificationReturnDestination } from "../onboarding-return";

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

it("carries a verification deep link through fresh sign-in without accepting a redirect loop", () => {
  expect(verificationReturnDestination("/verify?next=%2Flisting%2F42")).toBe("/listing/42");
  expect(verificationReturnDestination("/verify?next=%2Fjoin%2Factivate")).toBeNull();
  expect(verificationReturnDestination("/verify?next=%2F%2Fexample.com")).toBeNull();
});
