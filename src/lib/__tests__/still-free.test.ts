import { expect, it } from "vitest";
import { confirmedFree } from "@/lib/still-free";

it("says when a home was last confirmed, for four weeks", () => {
  const now = new Date("2027-02-10T12:00:00+01:00");
  const on = (day: string) => confirmedFree(new Date(`${day}T23:30:00+01:00`), now);
  expect(on("2027-02-10")).toBe("today");
  expect(on("2027-02-09")).toBe("yesterday");
  expect(on("2027-02-07")).toBe("3 days ago");
  expect(on("2027-01-13")).toBe("28 days ago");
  expect(on("2027-01-12")).toBeNull();
  expect(confirmedFree(null, now)).toBeNull();
});
