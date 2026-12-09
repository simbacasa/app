import { describe, it, expect } from "vitest";
import { gateHref, gateLinks, isGateKey } from "@/lib/member-gate";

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
