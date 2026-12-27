import { describe, expect, it, vi } from "vitest";

vi.mock("@/db", () => ({ getDb: vi.fn() }));

import { losesPaidDays } from "../personal-membership";

const now = new Date("2027-05-01T12:00:00Z");
const later = new Date("2028-03-01T12:00:00Z");
const check = (status: string, renewalAt: Date | null) => losesPaidDays({ available: true, billing: { status, renewalAt } }, now);

describe("warning before deleting an account", () => {
  it("warns while paid days are left, also after cancelling", () => {
    expect(check("active", later)).toBe(true);
  });

  it("stays quiet without paid days", () => {
    expect(losesPaidDays({ available: true, billing: null }, now)).toBe(false);
    expect(check("active", new Date("2027-04-01T12:00:00Z"))).toBe(false);
    for (const status of ["pending", "canceled", "withdrawn"]) expect(check(status, later)).toBe(false);
  });

  it("warns when the membership can't be loaded", () => {
    expect(losesPaidDays({ available: false }, now)).toBe(true);
  });
});
