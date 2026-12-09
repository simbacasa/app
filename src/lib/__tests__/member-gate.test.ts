import { describe, it, expect } from "vitest";
import { contactGateHref, gateHref, gateLinks, isGateKey } from "@/lib/member-gate";

describe("the members-only screen", () => {
  it("sends each bar item back to its own page after signing in", () => {
    expect(gateLinks("post")).toMatchObject({ path: "/post", signIn: "/sign-in?next=%2Fpost" });
    expect(gateLinks("my-posts").path).toBe("/my-listings");
    expect(gateLinks("profile").path).toBe("/profile");
    expect(gateHref("post")).toBe("/members-only?to=post");
  });

  it("never takes a URL from outside: anything unknown goes home", () => {
    for (const bad of ["https://evil.example", "//evil.example", "/admin", "toString", "__proto__", "", undefined, null, 3]) {
      expect(isGateKey(bad)).toBe(false);
      expect(gateLinks(bad)).toMatchObject({ key: null, path: "/", signIn: "/sign-in?next=%2F" });
    }
  });
});

describe("Say hello on a home, signed out", () => {
  it("goes through the members-only screen and back to that home", () => {
    expect(contactGateHref(42)).toBe("/members-only?to=listing-42");
    expect(gateLinks("listing-42")).toMatchObject({ key: null, path: "/listing/42", signIn: "/sign-in?next=%2Flisting%2F42" });
  });

  it("only takes a plain listing number", () => {
    for (const bad of ["listing-", "listing-0", "listing-12abc", "listing-//evil.example", "listing-1/../admin", "listing-12345678901"]) {
      expect(gateLinks(bad).path).toBe("/");
    }
  });
});
