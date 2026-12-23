import { afterEach, expect, it, vi } from "vitest";
import { brandedEmailSubject, emailArtworkOrigin } from "../transactional-email/branding";

afterEach(() => vi.unstubAllEnvs());

it("brands rendered and plain subjects once without repeating the name", () => {
  const subject = "SimbaCasa 🦁 — Confirm your email address";
  expect(brandedEmailSubject("🦁 Confirm your SimbaCasa email address")).toBe(subject);
  expect(brandedEmailSubject(subject)).toBe(subject);
  expect(brandedEmailSubject("You’re invited to SimbaCasa")).toBe("SimbaCasa 🦁 — You’re invited");
  expect(brandedEmailSubject("Deine SimbaCasa-Mitgliedschaft")).toBe("SimbaCasa 🦁 — Deine Mitgliedschaft");
});

it("loads staged artwork from the public staging origin only for that build", () => {
  vi.stubEnv("BETTER_AUTH_URL", "https://staging.simbacasa.com/");
  expect(emailArtworkOrigin()).toBe("https://staging.simbacasa.com/brand/email");
  vi.stubEnv("BETTER_AUTH_URL", "https://staging.simbacasa.com.example.com");
  expect(emailArtworkOrigin()).toBe("https://simbacasa.com/brand/email");
});
