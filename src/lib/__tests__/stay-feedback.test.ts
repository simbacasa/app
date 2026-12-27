/**
 * Private stay feedback (src/lib/stay-feedback.ts): the rules that need no
 * database, plus a check that nothing public can read other people's answers.
 */
import { describe, it, expect } from "vitest";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import {
  cleanHold, cleanNote, feedbackEditable, feedbackWindowOpen, isMood, nextFlagOpen,
  FEEDBACK_NOTE_MAX, FEEDBACK_PROMPT_DAYS,
} from "@/lib/stay-feedback";
import { communityMessagePayload } from "@/lib/telegram-direct";

const DAY = 86_400_000;

describe("when feedback can be given", () => {
  it("opens on the move-out day and closes 30 days later", () => {
    expect(feedbackWindowOpen(100, 99)).toBe(false);
    expect(feedbackWindowOpen(100, 100)).toBe(true);
    expect(feedbackWindowOpen(100, 100 + FEEDBACK_PROMPT_DAYS - 1)).toBe(true);
    expect(feedbackWindowOpen(100, 100 + FEEDBACK_PROMPT_DAYS)).toBe(false);
  });

  it("never opens for a stay without an end date", () => {
    expect(feedbackWindowOpen(null, 100)).toBe(false);
  });

  it("lets an answer change for 7 days", () => {
    const given = new Date("2026-12-01T10:00:00Z");
    expect(feedbackEditable(given, new Date(given.getTime() + 6 * DAY))).toBe(true);
    expect(feedbackEditable(given, new Date(given.getTime() + 7 * DAY))).toBe(false);
  });
});

describe("answers", () => {
  it("only knows three moods", () => {
    expect(isMood("great")).toBe(true);
    expect(isMood("not_right")).toBe(true);
    expect(isMood("bad")).toBe(false);
    expect(isMood(5)).toBe(false);
  });

  it("trims notes, drops empty ones, refuses long ones", () => {
    expect(cleanNote("  hi  ")).toBe("hi");
    expect(cleanNote("   ")).toBeNull();
    expect(cleanNote(undefined)).toBeNull();
    expect(cleanNote("x".repeat(FEEDBACK_NOTE_MAX))).toHaveLength(FEEDBACK_NOTE_MAX);
    expect(cleanNote("x".repeat(FEEDBACK_NOTE_MAX + 1))).toBeUndefined();
    expect(cleanNote(42)).toBeUndefined();
  });
});

describe("flags", () => {
  it("a new 'not right' opens a flag; other answers don't", () => {
    expect(nextFlagOpen("not_right", null)).toBe(true);
    expect(nextFlagOpen("fine", null)).toBe(false);
    expect(nextFlagOpen("great", null)).toBe(false);
  });

  it("keeps an admin's 'handled' when the person only edits their note", () => {
    expect(nextFlagOpen("not_right", { mood: "not_right", flagOpen: false })).toBe(false);
    expect(nextFlagOpen("not_right", { mood: "not_right", flagOpen: true })).toBe(true);
  });

  it("opens when changed to 'not right', closes when changed away", () => {
    expect(nextFlagOpen("not_right", { mood: "fine", flagOpen: false })).toBe(true);
    expect(nextFlagOpen("great", { mood: "not_right", flagOpen: true })).toBe(false);
  });
});

describe("the bot reminder", () => {
  it("links to the stay's feedback page and says it's private", () => {
    const payload = communityMessagePayload(42, "feedback", false, { id: 7 });
    expect(payload.text).toContain("Your feedback stays between you and the SimbaCasa team.");
    expect(payload.reply_markup.inline_keyboard[0][0].url).toMatch(/\/stays\/7\/feedback$/);
  });
});

describe("keeping a concern for a legal claim", () => {
  const now = new Date("2027-01-15T12:00:00+01:00");
  it("needs a reason and a real review day within a year", () => {
    expect(cleanHold(" Damage claim ", "2027-03-01", now)).toEqual({ reason: "Damage claim", until: "2027-03-01" });
    expect(cleanHold("Claim", "2028-01-15", now)).not.toBeNull();
    for (const until of ["2027-01-15", "2028-01-16", "2027-02-30", "soon", undefined]) expect(cleanHold("Claim", until, now)).toBeNull();
    for (const reason of ["  ", "x".repeat(501), undefined]) expect(cleanHold(reason, "2027-03-01", now)).toBeNull();
  });
});

describe("privacy", () => {
  // Everyone's answers (feedbackForAdmin) are read only by the admin page.
  // Anything else may only use the functions that return a person's own answer.
  it("only the admin page reads everyone's feedback", () => {
    const root = join(__dirname, "..", "..");
    const files: string[] = [];
    const walk = (dir: string) => {
      for (const name of readdirSync(dir)) {
        const p = join(dir, name);
        if (statSync(p).isDirectory()) { if (name !== "__tests__") walk(p); }
        else if (/\.tsx?$/.test(name)) files.push(p);
      }
    };
    walk(root);
    const readers = files
      .filter((f) => /\b(feedbackForAdmin|stayFeedback)\b/.test(readFileSync(f, "utf8")))
      .map((f) => relative(root, f).split("\\").join("/"))
      .sort();
    expect(readers).toEqual([
      "app/admin/page.tsx",
      "db/schema.ts",
      "lib/bot.ts", // only to tell admins that a flag was opened
      "lib/data-retention-policy.ts", // only how long it is kept
      "lib/data-retention.ts", // only its number and date, to delete it on time
      "lib/stay-feedback.ts",
    ]);
  });
});
