import { describe, expect, it } from "vitest";
import { cutoff, deletedFrom, keepFor, photoSweepAllowed, retentionMode, type Period } from "../data-retention-policy";

const due = (period: Period, since: string, now: string) => new Date(since) < cutoff(period, new Date(now));

describe("how long data is kept", () => {
  it("counts years from the end of the calendar year in Berlin", () => {
    const period = keepFor.removedMemberRecord;
    // Berlin's new year starts at 23:00 UTC.
    expect(due(period, "2026-12-26T12:00:00Z", "2029-12-31T22:59:59Z")).toBe(false);
    expect(due(period, "2026-12-26T12:00:00Z", "2029-12-31T23:00:00Z")).toBe(true);
    expect(deletedFrom(period, new Date("2026-12-26T12:00:00Z")).toISOString()).toBe("2029-12-31T23:00:00.000Z");
    // 00:30 on 1 January 2027 in Berlin belongs to 2027, although it is still 2026 in UTC.
    expect(due(period, "2026-12-31T23:30:00Z", "2030-06-01T00:00:00Z")).toBe(false);
    expect(due(period, "2026-12-31T22:30:00Z", "2030-06-01T00:00:00Z")).toBe(true);
    expect(due(keepFor.contractRecord, "2026-01-01T12:00:00Z", "2032-12-31T12:00:00Z")).toBe(false);
    expect(due(keepFor.contractRecord, "2026-01-01T12:00:00Z", "2033-01-01T12:00:00Z")).toBe(true);
  });

  it("counts months from the day itself and never early at the end of a month", () => {
    const period = keepFor.declinedApplication;
    expect(due(period, "2026-07-15T10:00:00Z", "2027-01-15T10:00:00Z")).toBe(false);
    expect(due(period, "2026-07-15T10:00:00Z", "2027-01-15T10:00:01Z")).toBe(true);
    expect(due(period, "2026-08-31T10:00:00Z", "2027-02-28T23:00:00Z")).toBe(false);
    expect(due(period, "2026-08-31T10:00:00Z", "2027-03-01T10:00:00Z")).toBe(true);
    expect(deletedFrom(period, new Date("2026-08-31T10:00:00Z")).toISOString()).toBe("2027-02-28T10:00:00.000Z");
    expect(cutoff(keepFor.inactiveAccount, new Date("2028-02-29T00:00:00Z")).toISOString()).toBe("2026-02-28T00:00:00.000Z");
  });

  it("warns a month before an unused account is deleted", () => {
    expect(keepFor.inactiveAccount.months - keepFor.inactiveAccountWarning.months).toBe(1);
  });

  it("deletes nothing unless it is switched on", () => {
    expect(retentionMode({ VERCEL_ENV: "production" })).toBe("off");
    expect(retentionMode({ APP_ENV: "production" })).toBe("off");
    expect(retentionMode({ VERCEL_ENV: "preview", APP_ENV: "staging" })).toBe("list");
    expect(retentionMode({ VERCEL_ENV: "production", DATA_RETENTION_MODE: "yes" })).toBe("off");
    expect(retentionMode({ VERCEL_ENV: "production", DATA_RETENTION_MODE: "delete" })).toBe("delete");
  });

  it("only sweeps leftover photos in the bucket it was told to", () => {
    const env = { DATA_RETENTION_MODE: "delete", R2_BUCKET: "live-photos" };
    expect(photoSweepAllowed(env)).toBe(false);
    expect(photoSweepAllowed({ ...env, DATA_RETENTION_PHOTO_BUCKET: "staging-photos" })).toBe(false);
    expect(photoSweepAllowed({ ...env, DATA_RETENTION_PHOTO_BUCKET: "live-photos" })).toBe(true);
    expect(photoSweepAllowed({ ...env, DATA_RETENTION_PHOTO_BUCKET: "live-photos", DATA_RETENTION_MODE: "list" })).toBe(false);
  });
});
