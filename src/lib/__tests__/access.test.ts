import { describe, it, expect, vi } from "vitest";

const redirect = vi.fn((url: string) => { throw new Error(`redirect ${url}`); });
vi.mock("next/navigation", () => ({ redirect: (url: string) => redirect(url) }));

const { canSeeNames, withoutIdentity, requireSignedIn } = await import("../access");

const viewer = (memberStatus: "pending" | "member" | "rejected", extra: Partial<{ isAdmin: boolean; isBanned: boolean }> = {}) =>
  ({ memberStatus, isAdmin: false, isBanned: false, ...extra });

describe("who sees what", () => {
  it("only approved members see who posted; the admin flag grants nothing on the member site", () => {
    expect(canSeeNames(null)).toBe(false);
    expect(canSeeNames(viewer("pending"))).toBe(false);
    expect(canSeeNames(viewer("rejected"))).toBe(false);
    expect(canSeeNames(viewer("member"))).toBe(true);
    expect(canSeeNames(viewer("pending", { isAdmin: true }))).toBe(false);
    expect(canSeeNames(viewer("member", { isBanned: true }))).toBe(false);
  });

  it("drops the name and photo, keeps the rest", () => {
    expect(withoutIdentity({ id: "u1", name: "Ben", image: "avatars/x.jpg" }))
      .toEqual({ id: "u1", name: null, image: null });
  });

  it("sends anyone not signed in to Telegram sign-in, then back", () => {
    expect(() => requireSignedIn(null, "/listing/7")).toThrow("redirect /sign-in?next=%2Flisting%2F7");
    expect(() => requireSignedIn(viewer("pending"), "/listing/7")).not.toThrow();
  });
});
