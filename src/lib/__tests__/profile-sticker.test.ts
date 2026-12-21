import { describe, expect, it } from "vitest";
import { stickerColours, stickerPreferences } from "../profile-sticker";
import { profileSchema } from "../validation";

describe("member profile stickers", () => {
  it("uses ivory for existing members without a saved preference", () => {
    expect(stickerPreferences(null)).toEqual({ colour: "ivory", pattern: "plain" });
    expect(profileSchema.parse({ name: "João da Silva" }).profileSticker).toBeUndefined();
  });

  it.each(["grid", "stripes", "sunrise"])("renders the colour from a historical %s preference as a solid", pattern => {
    const saved = { colour: "sage", pattern };
    expect(stickerPreferences(saved)).toEqual({ colour: "sage", pattern: "plain" });
    expect(saved.pattern).toBe(pattern);
    expect(profileSchema.safeParse({ profileSticker: saved }).success).toBe(false);
  });

  it("accepts every approved colour without requiring a pattern", () => {
    for (const colour of Object.keys(stickerColours)) {
      expect(profileSchema.parse({ profileSticker: { colour } }).profileSticker).toEqual({ colour, pattern: "plain" });
    }
    expect(profileSchema.safeParse({ profileSticker: { colour: "#123456" } }).success).toBe(false);
  });
});
