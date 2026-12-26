import { afterEach, expect, it, vi } from "vitest";
import { signInInviteLine } from "../sign-in-copy";

afterEach(() => vi.unstubAllEnvs());

it.each(["", "true"])("mentions the Telegram group when SHOW_GROUP_MEMBER_HINT is %j", value => {
  vi.stubEnv("SHOW_GROUP_MEMBER_HINT", value);
  expect(signInInviteLine()).toBe("New here? Our door opens with an invite from a member or through our Telegram group. Sign in to apply.");
});

it("leaves the Telegram group out when SHOW_GROUP_MEMBER_HINT is false", () => {
  vi.stubEnv("SHOW_GROUP_MEMBER_HINT", "false");
  expect(signInInviteLine()).toBe("New here? Our door opens with an invite from a member. Sign in to apply.");
});
