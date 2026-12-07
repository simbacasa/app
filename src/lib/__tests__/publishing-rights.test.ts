/**
 * Launch-free publishing rules without a database: campaign configuration,
 * day boundaries (Europe/Berlin, incl. DST) and the per-post decision.
 * The same functions decide for offers and searches; the database tests
 * (publishing-rights.db.test.ts) run them through the real routes.
 */
import { describe, it, expect } from "vitest";
import {
  launchCampaign, basisAt, campaignDay, campaignHasEnded, needsMembershipToPublish, isLaunchFree,
  type PostRights,
} from "../publishing-rights";

// A made-up start for tests only; production reads LAUNCH_CAMPAIGN_START.
const campaign = launchCampaign({ LAUNCH_CAMPAIGN_START: "2027-03-01" })!;
const at = (iso: string) => new Date(iso);
const free: PostRights = { publishBasis: "launch_free", launchFreeEndedAt: null };
const paid: PostRights = { publishBasis: "membership", launchFreeEndedAt: null };

describe("campaign configuration", () => {
  it("is off until a start date is configured", () => {
    expect(launchCampaign({})).toBeNull();
    expect(basisAt(at("2030-01-01T12:00:00Z"), null).basis).toBe("pre_launch");
    expect(needsMembershipToPublish(null, at("2030-01-01T12:00:00Z"), null)).toBe(false);
  });

  it("defaults to 42 days with a provenance label, and both are configurable", () => {
    expect(campaign).toMatchObject({ id: "launch-2027-03-01", days: 42 });
    expect(campaign.endDay - campaign.startDay).toBe(42);
    const custom = launchCampaign({ LAUNCH_CAMPAIGN_START: "2027-03-01", LAUNCH_CAMPAIGN_DAYS: "7", LAUNCH_CAMPAIGN_ID: "pilot" })!;
    expect(custom).toMatchObject({ id: "pilot", days: 7 });
  });

  it("refuses malformed settings instead of guessing", () => {
    expect(() => launchCampaign({ LAUNCH_CAMPAIGN_START: "1 March 2027" })).toThrow();
    expect(() => launchCampaign({ LAUNCH_CAMPAIGN_START: "2027-03-01", LAUNCH_CAMPAIGN_DAYS: "0" })).toThrow();
    expect(() => launchCampaign({ LAUNCH_CAMPAIGN_START: "2027-03-01", LAUNCH_CAMPAIGN_DAYS: "4.5" })).toThrow();
  });
});

describe("required case 1/2/4/13: campaign boundaries (Berlin time)", () => {
  it("1. day 1 starts at 00:00 Berlin on the start date → free", () => {
    expect(basisAt(at("2027-02-28T22:59:59Z"), campaign).basis).toBe("pre_launch"); // 23:59:59 CET
    expect(basisAt(at("2027-02-28T23:00:00Z"), campaign)).toEqual({ basis: "launch_free", campaignId: "launch-2027-03-01" });
    expect(campaignDay(at("2027-02-28T23:00:00Z"), campaign)).toBe(1);
  });

  it("2. day 42 is free until 23:59:59 Berlin (after the DST change)", () => {
    // 2027-04-11 is day 42; Berlin is on CEST (UTC+2) by then.
    expect(campaignDay(at("2027-04-11T10:00:00Z"), campaign)).toBe(42);
    expect(basisAt(at("2027-04-11T21:59:59.999Z"), campaign).basis).toBe("launch_free");
  });

  it("4. day 43 from 00:00 Berlin → membership required for a new post", () => {
    expect(basisAt(at("2027-04-11T22:00:00Z"), campaign).basis).toBe("membership");
    expect(campaignDay(at("2027-04-11T22:00:00Z"), campaign)).toBe(43);
    expect(needsMembershipToPublish(null, at("2027-04-11T22:00:00Z"), campaign)).toBe(true);
    expect(campaignHasEnded(at("2027-04-11T21:59:59Z"), campaign)).toBe(false);
    expect(campaignHasEnded(at("2027-04-11T22:00:00Z"), campaign)).toBe(true);
  });

  it("13. every function agrees on the same instant (no off-by-one between them)", () => {
    for (let ms = Date.parse("2027-04-11T21:59:58Z"); ms <= Date.parse("2027-04-11T22:00:01Z"); ms += 500) {
      const now = new Date(ms);
      const inside = campaignDay(now, campaign) <= campaign.days;
      expect(basisAt(now, campaign).basis === "launch_free").toBe(inside);
      expect(campaignHasEnded(now, campaign)).toBe(!inside);
      expect(needsMembershipToPublish(null, now, campaign)).toBe(!inside);
    }
  });
});

describe("required case 3/5/6/7/11: a post's own status decides", () => {
  const later = at("2027-09-01T12:00:00Z");

  it("3/5/6/7. a launch-free post never needs a membership while its owner keeps it", () => {
    expect(needsMembershipToPublish(free, later, campaign)).toBe(false);
    expect(isLaunchFree(free)).toBe(true);
  });

  it("a membership-based post needs one even if a campaign were somehow running", () => {
    expect(needsMembershipToPublish(paid, at("2027-03-10T12:00:00Z"), campaign)).toBe(true);
  });

  it("11. after withdrawal or fulfilment it is treated like a new post", () => {
    const ended: PostRights = { publishBasis: "launch_free", launchFreeEndedAt: at("2027-03-20T10:00:00Z") };
    expect(isLaunchFree(ended)).toBe(false);
    expect(needsMembershipToPublish(ended, later, campaign)).toBe(true);
    // During the campaign it may go back up, but only as any new post could.
    expect(needsMembershipToPublish(ended, at("2027-03-25T12:00:00Z"), campaign)).toBe(false);
  });

  it("pre-launch (pilot) posts are not gated while their owner keeps them", () => {
    expect(needsMembershipToPublish({ publishBasis: "pre_launch", launchFreeEndedAt: null }, later, campaign)).toBe(false);
  });
});
