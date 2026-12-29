import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { dropInvitation, keepInvitation, keptInvitation } from "../kept-invitation";

beforeEach(() => {
  const values = new Map<string, string>();
  vi.stubGlobal("sessionStorage", {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => { values.set(key, value); },
    removeItem: (key: string) => { values.delete(key); },
  });
});
afterEach(() => vi.unstubAllGlobals());

it("keeps the newest invitation and only forgets the one that stopped working", () => {
  expect(keptInvitation()).toBeNull();
  keepInvitation("first");
  keepInvitation("second");
  dropInvitation("first");
  expect(keptInvitation()).toBe("second");
  dropInvitation("second");
  expect(keptInvitation()).toBeNull();
});

it("carries on when the browser refuses storage", () => {
  const refuse = () => { throw new Error("blocked"); };
  vi.stubGlobal("sessionStorage", { getItem: refuse, setItem: refuse, removeItem: refuse });
  expect(() => { keepInvitation("code"); dropInvitation(); }).not.toThrow();
  expect(keptInvitation()).toBeNull();
});
