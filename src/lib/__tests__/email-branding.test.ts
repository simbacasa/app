import { afterEach, expect, it, vi } from "vitest";
import { cleanEmailSubject, emailArtworkOrigin } from "../transactional-email/branding";

afterEach(() => vi.unstubAllEnvs());

it("cleans queued subject prefixes and keeps useful branding", () => {
  const subject = "Confirm your email address";
  expect(cleanEmailSubject("🦁 Confirm your email address")).toBe(subject);
  expect(cleanEmailSubject(`SimbaCasa 🦁 — ${subject}`)).toBe(subject);
  expect(cleanEmailSubject(subject)).toBe(subject);
  expect(cleanEmailSubject("You’re invited to SimbaCasa")).toBe("You’re invited to SimbaCasa");
  expect(cleanEmailSubject("Bestätige deine E-Mail-Adresse")).toBe("Bestätige deine E-Mail-Adresse");
});

it("loads staged artwork from the public staging origin only for that build", () => {
  vi.stubEnv("BETTER_AUTH_URL", "https://staging.simbacasa.com/");
  expect(emailArtworkOrigin()).toBe("https://staging.simbacasa.com/brand/email");
  vi.stubEnv("BETTER_AUTH_URL", "https://staging.simbacasa.com.example.com");
  expect(emailArtworkOrigin()).toBe("https://simbacasa.com/brand/email");
});
