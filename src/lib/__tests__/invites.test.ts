import { describe, it, expect, vi } from "vitest";
import { newInviteCode, inviteUrl } from "../invites";
import { contactChannels } from "../contact";
import { joinSchema, profileSchema } from "../validation";
import { communityApplicationSchema } from "../community-application";
import { lionAvatarIds, lionAvatarUrl } from "../lion-avatars";
import { profilePortraitImage } from "../profile-portrait-image";

describe("invite codes", () => {
  it("are 24 unambiguous characters", () => {
    const code = newInviteCode();
    expect(code).toMatch(/^[2-9a-km-zA-HJ-NP-Z]{24}$/);
  });

  it("don't repeat", () => {
    const codes = new Set(Array.from({ length: 1000 }, newInviteCode));
    expect(codes.size).toBe(1000);
  });

  it("make a /join link", () => {
    expect(inviteUrl("abc")).toMatch(/\/join\/abc$/);
  });
});

describe("asking to join", () => {
  const application = { motivation: "To find a room.", socialUrl: null };
  const submission = { code: null, name: "Finn", application };

  it("requires a name and a private introduction without requiring a bio or photo", () => {
    expect(joinSchema.safeParse(submission).success).toBe(true);
    expect(joinSchema.safeParse({ ...submission, name: "" }).success).toBe(false);
    expect(joinSchema.safeParse({ ...submission, application: undefined }).success).toBe(false);
    expect(joinSchema.safeParse({ ...submission, application: { ...application, motivation: "  " } }).success).toBe(false);
  });

  it("accepts an optional answer to one known profile question", () => {
    expect(joinSchema.safeParse({
      ...submission, profileAnswer: { prompt: "perfectSunday", answer: "Coffee and a long walk." },
    }).success).toBe(true);
    expect(joinSchema.safeParse({
      ...submission, profileAnswer: { prompt: "unknown", answer: "Coffee and a long walk." },
    }).success).toBe(false);
  });

  it("accepts an omitted or valid social link and rejects malformed links", () => {
    const modern = { motivation: "To find a room.", email: "finn@example.com", code: null, accepted: true };
    for (const socialUrl of [undefined, "", "https://example.com/finn"]) {
      expect(communityApplicationSchema.safeParse({ ...modern, socialUrl }).success).toBe(true);
    }
    expect(joinSchema.safeParse({ ...submission, application: { ...application, socialUrl: "https://example.com/finn" } }).success).toBe(true);
    for (const socialUrl of ["testing", "anything", "@finn", "https://constructor/finn"]) {
      expect(communityApplicationSchema.safeParse({ ...modern, socialUrl }).success).toBe(false);
      expect(joinSchema.safeParse({ ...submission, application: { ...application, socialUrl } }).success).toBe(false);
    }
    expect(joinSchema.safeParse({
      ...submission, application: { ...application, socialUrl: "https://www.instagram.com/finn/" },
      avatarKey: "avatars/0f8fad5b-d9cb-469f-a165-70867728950e.jpg",
    }).success).toBe(true);
    expect(joinSchema.safeParse({
      ...submission, application: { ...application, socialUrl: "linkedin.com/in/finn" },
    }).success).toBe(true);
    expect(joinSchema.safeParse({ ...submission, avatarKey: "elsewhere/x.jpg" }).success).toBe(false);
  });
});

describe("profile", () => {
  it("accepts only our own avatar uploads", () => {
    const key = "avatars/0b6e7c1e-3f4a-4c55-9a6d-2b1f0c9e8d7a.jpg";
    expect(profileSchema.safeParse({ avatarKey: key }).success).toBe(true);
    expect(profileSchema.safeParse({ avatarKey: null }).success).toBe(true);
    expect(profileSchema.safeParse({ avatarKey: "https://evil.example/x.jpg" }).success).toBe(false);
    expect(profileSchema.safeParse({ avatarKey: "uploads/0b6e7c1e-3f4a-4c55-9a6d-2b1f0c9e8d7a.jpg" }).success).toBe(false);
  });

  it("accepts only approved lion portraits and leaves an omitted choice untouched", () => {
    expect(profileSchema.safeParse({ avatarId: "classic" }).success).toBe(true);
    expect(profilePortraitImage({ avatarId: "classic" })).toBe(lionAvatarUrl("classic"));
    vi.stubEnv("NODE_ENV", "production");
    try {
      for (const avatarId of lionAvatarIds) {
        expect(profileSchema.safeParse({ avatarId }).success).toBe(true);
        expect(profilePortraitImage({ avatarId })).toBe(lionAvatarUrl(avatarId));
      }
      expect(profileSchema.safeParse({ avatarId: "../private/id" }).success).toBe(false);
      expect(profileSchema.safeParse({ avatarId: "classic", avatarKey: null }).success).toBe(false);
      expect(profilePortraitImage({})).toBeUndefined();
      expect(profilePortraitImage({ avatarKey: null })).toBeNull();
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it("parses a legacy introduction for comparison with the stored profile", () => {
    const bio = "x".repeat(601);
    expect(profileSchema.parse({ bio }).bio).toBe(bio);
  });
});

describe("contact", () => {
  it("is Telegram only", () => {
    expect(contactChannels({ telegramHandle: "@anna_b" })).toEqual([
      { method: "telegram", handle: "@anna_b", url: "https://t.me/anna_b" },
    ]);
    expect(contactChannels({ telegramHandle: null })).toEqual([]);
  });
});
