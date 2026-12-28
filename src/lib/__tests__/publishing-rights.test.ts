/**
 * The charging rule as pure functions. The database tests
 * (publishing-rights.db.test.ts) run it through the real routes.
 */
import { describe, it, expect } from "vitest";
import { chargingStartDay, chargingHasStarted } from "../publishing-rights";

const at = (iso: string) => new Date(iso);

describe("charging start", () => {
  it("charges when CHARGING_STARTS is unset: nothing is free without a date", () => {
    expect(chargingStartDay({})).toBeNull();
    expect(chargingStartDay({ CHARGING_STARTS: "  " })).toBeNull();
    expect(chargingHasStarted(at("2030-01-01T12:00:00Z"), null)).toBe(true);
  });

  it("refuses a malformed date", () => {
    expect(() => chargingStartDay({ CHARGING_STARTS: "11 Jan 2027" })).toThrow();
    expect(() => chargingStartDay({ CHARGING_STARTS: "2027-1-11" })).toThrow();
  });

  it("starts at 00:00 Berlin on the charging day (winter, UTC+1)", () => {
    const day = chargingStartDay({ CHARGING_STARTS: "2027-01-11" });
    expect(chargingHasStarted(at("2027-01-10T22:59:59Z"), day)).toBe(false); // 23:59:59 Berlin
    expect(chargingHasStarted(at("2027-01-10T23:00:00Z"), day)).toBe(true);  // 00:00 Berlin
    expect(chargingHasStarted(at("2027-06-01T12:00:00Z"), day)).toBe(true);
  });

  it("starts at 00:00 Berlin on the charging day (summer, UTC+2)", () => {
    const day = chargingStartDay({ CHARGING_STARTS: "2027-07-01" });
    expect(chargingHasStarted(at("2027-06-30T21:59:59Z"), day)).toBe(false);
    expect(chargingHasStarted(at("2027-06-30T22:00:00Z"), day)).toBe(true);
  });
});

import { freeLaunchWeeksText, freePostingText, launchTerms } from "../launch-copy";
import { termsDocuments } from "../legal-documents";
import { membershipTermsAnnual } from "../membership-terms-monthly";
import { publishingEmailPayload } from "../transactional-email/publishing";
import { toDayNumber } from "../dates";

describe("free posting sentence", () => {
  const start = toDayNumber("2027-02-26");
  it("promises nothing free while no date is set", () => {
    expect(freePostingText("en", new Date("2027-02-01T12:00:00Z"), null)).toBeNull();
  });
  it("names the last free day", () => {
    expect(freePostingText("en", new Date("2027-02-25T22:59:00Z"), start)).toBe("Posting is free until 25 February 2027.");
    expect(freePostingText("de", new Date("2027-02-25T22:59:00Z"), start)).toBe("Bis zum 25. Februar 2027 kannst du kostenlos veröffentlichen.");
  });
  it("disappears from 00:00 Berlin on the charging day", () => {
    expect(freePostingText("en", new Date("2027-02-25T23:00:00Z"), start)).toBeNull();
  });
  it("has a version without a date that disappears at the same moment", () => {
    expect(freeLaunchWeeksText("en", new Date("2027-02-25T22:59:00Z"), start)).toBe("Posting is free for the first six weeks after launch.");
    expect(freeLaunchWeeksText("en", new Date("2027-02-25T23:00:00Z"), start)).toBeNull();
    expect(freeLaunchWeeksText("en", new Date("2027-02-01T12:00:00Z"), null)).toBeNull();
  });
});

describe("every launch text follows the setting", () => {
  const day = toDayNumber("2027-03-11");
  const posting = (locale: "en" | "de", startDay: number | null) => termsDocuments(startDay)[locale].sections[2].body[0];
  const contract = (locale: "en" | "de", startDay: number | null) => membershipTermsAnnual(startDay)[locale][3][1];

  it("names the last free day in the Terms and in the contract", () => {
    expect(posting("en", day)).toMatch(/^During our free launch, up to and including 10 March 2027, eligible members can post for free\. After that, you need /);
    expect(posting("de", day)).toMatch(/^In unserer kostenlosen Startphase bis einschließlich 10\. März 2027 können .+ veröffentlichen\. Danach ist für neue /);
    expect(contract("en", day).startsWith(launchTerms("en", day))).toBe(true);
    expect(contract("de", day).startsWith(launchTerms("de", day))).toBe(true);
  });

  it("promises nothing free in the Terms or the contract while no date is set", () => {
    expect(posting("en", null)).toMatch(/^You need valid publishing access /);
    expect(posting("de", null)).toMatch(/^Für neue Angebote .+ ist eine gültige Veröffentlichungsberechtigung erforderlich\.$/);
    expect(contract("en", null)).toMatch(/^Eligible posts /);
    expect(contract("de", null)).toMatch(/^Berechtigte Beiträge /);
  });

  it("never says how many weeks the launch lasts", () => {
    const message = publishingEmailPayload("founding", { end: "2027-03-11T12:00:00Z" }, path => `https://simbacasa.com${path}`).text;
    expect(message).toContain("From 11 March 2027, new posts will need an annual membership");
    expect(JSON.stringify([termsDocuments(day), membershipTermsAnnual(day), message])).not.toMatch(/six weeks|sechs Wochen|free weeks/i);
  });
});
