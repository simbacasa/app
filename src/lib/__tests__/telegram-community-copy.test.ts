import { communityMessagePayload } from "../telegram-direct";
import { describe, expect, it } from "vitest";
import { communityMessageKinds, telegramCommunityCopy } from "../telegram-community-copy";

describe("Telegram community message inventory", () => {
  it.each(communityMessageKinds)("provides equivalent actions in both languages for %s", kind => {
    const details = kind === "offer" || kind === "search" ? { id: 42, title: kind === "offer" ? "A room in Berlin" : undefined } : undefined;
    const english = telegramCommunityCopy(kind, false, details);
    const german = telegramCommunityCopy(kind, true, details);
    expect(english.path).toBe(german.path);
    expect(english.button).not.toBe(german.button);
    expect(english.heading).not.toBe(german.heading);
  });

  it("routes welcome buttons through Telegram sign-in and preserves German", () => {
    for (const de of [false, true]) {
      const [row] = communityMessagePayload(42, "welcome", de).reply_markup.inline_keyboard;
      const button = row[0];
      const url = new URL(button.url);
      expect(url.pathname).toBe("/sign-in");
      expect(url.searchParams.get("welcome")).toBe("1");
      expect(url.searchParams.get("lang")).toBe(de ? "de" : null);
      expect(button.text).toBe(de ? "SimbaCasa entdecken" : "Explore SimbaCasa");
    }
  });

  it("keeps the original home title in both languages", () => {
    expect(telegramCommunityCopy("offer", true, { id: 42, title: "A room in Berlin" })).toMatchObject({
      body: "A room in Berlin", path: "/listing/42",
    });
  });
});
