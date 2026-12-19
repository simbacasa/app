import { runInNewContext } from "node:vm";
import { expect, it } from "vitest";
import { localMastheadAtmosphere, mastheadBootstrap } from "../masthead-atmosphere";

it.each([
  ["Europe/Berlin", "2026-12-21T16:30:00+01:00", "evening"],
  ["Europe/Berlin", "2026-06-21T16:30:00+02:00", "daytime"],
  ["Europe/Berlin", "2026-06-21T21:30:00+02:00", "evening"],
  ["Australia/Sydney", "2026-12-21T17:00:00+11:00", "daytime"],
  ["Australia/Sydney", "2026-06-21T17:00:00+10:00", "evening"],
  ["Asia/Singapore", "2026-06-21T19:15:00+08:00", "evening"],
  ["America/New_York", "2026-06-21T23:00:00-04:00", "evening"],
  ["Europe/Berlin", "2026-12-17T15:27:00+01:00", "daytime"],
  ["Europe/Berlin", "2026-12-17T15:28:00+01:00", "evening"],
  ["Europe/Berlin", "2026-12-17T18:57:00+01:00", "evening"],
  ["Europe/Berlin", "2026-12-17T18:58:00+01:00", "night"],
  ["Europe/Berlin", "2026-06-22T00:39:00+02:00", "evening"],
  ["Europe/Berlin", "2026-06-22T00:40:00+02:00", "night"],
  ["Australia/Sydney", "2026-12-17T23:17:00+11:00", "evening"],
  ["Australia/Sydney", "2026-12-17T23:18:00+11:00", "night"],
] as const)("uses the same scene before and after hydration in %s at %s", (zone, iso, expected) => {
  expect(localMastheadAtmosphere(new Date(iso), zone)).toBe(expected);
  const dataset: { homeAtmosphere?: string } = {};
  runInNewContext(mastheadBootstrap, {
    document: { documentElement: { dataset } },
    Date: class extends Date { constructor() { super(iso); } },
    Intl: { DateTimeFormat: () => ({ resolvedOptions: () => ({ timeZone: zone }) }) },
  });
  expect(dataset.homeAtmosphere).toBe(expected);
});
