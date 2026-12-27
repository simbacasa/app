import { profileSchema } from "../validation";
import { expect, it } from "vitest";
import { displayNameError, displayNameLength } from "../display-name";

it("counts international display names by visible characters, including internal spaces", () => {
  expect(displayNameLength("  A\u0301na María  ")).toBe(9);
  expect(displayNameLength("👩🏽‍🚀")).toBe(1);
  const complex = "👩🏽‍🚀".repeat(16);
  expect(profileSchema.safeParse({ name: complex }).success).toBe(true);
  expect(displayNameError(complex)).toBeNull();
  expect(displayNameError("A\u0301na María " + "界".repeat(6))).toBeNull();
  expect(displayNameError("A\u0301na María " + "界".repeat(7))).toMatch(/16/);
  expect(displayNameError("   ")).toMatch(/Enter/);
});

it("allows an unchanged legacy name without treating it as a new name", () => {
  const legacy = "Alexandria Magdalena Rivera Fernández";
  expect(displayNameError(legacy, legacy)).toBeNull();
  expect(displayNameError(legacy + "a", legacy)).toMatch(/16/);
});

it("refuses names that look like the SimbaCasa team", () => {
  for (const name of ["SimbaCasa Team", "Simba Casa", "s.i.m.b.a casa", "Admin", "ADMIN 2", "Support", "The Team", "Ｓｉｍｂａｃａｓａ"]) {
    expect(displayNameError(name), name).toMatch(/SimbaCasa team/);
  }
  for (const name of ["Simba", "Casa Lola", "Adminah", "Steamy", "Anna Staffler", "Simona"]) expect(displayNameError(name), name).toBeNull();
  expect(displayNameError("Admin", "Admin")).toBeNull();
});
