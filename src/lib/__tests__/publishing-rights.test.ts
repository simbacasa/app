/**
 * The charging rule as pure functions. The database tests
 * (publishing-rights.db.test.ts) run it through the real routes.
 */
import { describe, it, expect } from "vitest";
import { chargingStartDay, chargingHasStarted } from "../publishing-rights";

const at = (iso: string) => new Date(iso);

describe("charging start", () => {
  it("is free while CHARGING_STARTS is unset", () => {
    expect(chargingStartDay({})).toBeNull();
    expect(chargingStartDay({ CHARGING_STARTS: "  " })).toBeNull();
    expect(chargingHasStarted(at("2030-01-01T12:00:00Z"), null)).toBe(false);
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
