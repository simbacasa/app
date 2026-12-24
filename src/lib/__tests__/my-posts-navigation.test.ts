import { expect, it } from "vitest";
import { myPostsOrigin, postEditorHref, postEditorReturn, withMyPostsOrigin } from "../my-posts-navigation";

it("carries a contextual origin through viewing, editing, and returning to posts", () => {
  const origin = "/profile?lang=de#settings";
  const details = new URL(withMyPostsOrigin("/listing/12", origin), "https://simbacasa.invalid");
  const edit = new URL(withMyPostsOrigin("/listing/12/edit", details.searchParams.get("from")), details);
  expect(withMyPostsOrigin("/my-listings?feedback=sent", edit.searchParams.get("from")))
    .toBe("/my-listings?feedback=sent&from=%2Fprofile%3Flang%3Dde%23settings");
  expect(withMyPostsOrigin("/my-listings", undefined)).toBe("/my-listings");
});

it.each(["//elsewhere.test", "/\\elsewhere.test", "/a/..//elsewhere.test", "https://elsewhere.test", "/my-listings?from=/profile", "/api/account", "/sign-in"])(
  "rejects an unsafe or recursive return destination %s", value => expect(myPostsOrigin(value)).toBeNull(),
);

it("returns to the originating editor context and preserves the existing origin", () => {
  const origin = "/profile#account";
  expect(postEditorHref("/listing/12", origin, "posts", true))
    .toBe("/listing/12/edit?from=%2Fprofile%23account&return=posts&lang=de");
  expect(postEditorReturn("/listing/12", origin, "posts", true))
    .toBe("/my-listings?lang=de&from=%2Fprofile%23account");
  expect(postEditorReturn("/listing/12", origin, undefined))
    .toBe("/listing/12?from=%2Fprofile%23account");
  expect(postEditorReturn("/requests/12", null, "profile")).toBe("/profile");
  expect(postEditorReturn("/requests/12", null, "//other.test")).toBe("/requests/12");
});
