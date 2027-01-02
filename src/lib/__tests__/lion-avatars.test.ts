import { existsSync } from "node:fs";
import { expect, it } from "vitest";
import { lionAvatarIds, lionAvatarUrl, lionPortraitSource } from "../lion-avatars";

it("has a light copy of every lion and leaves other pictures alone", () => {
  for (const id of lionAvatarIds) {
    expect(lionPortraitSource(lionAvatarUrl(id))).toBe(`/avatars/lions/${id}.webp`);
    expect(existsSync(`public${lionPortraitSource(lionAvatarUrl(id))}`)).toBe(true);
  }
  expect(lionPortraitSource("https://example.com/me.png")).toBe("https://example.com/me.png");
});
