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

  it("keeps the original home title in both languages", () => {
    expect(telegramCommunityCopy("offer", true, { id: 42, title: "A room in Berlin" })).toMatchObject({
      body: "A room in Berlin", path: "/listing/42",
    });
  });
});
