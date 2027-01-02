import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { HOSTS, SEARCH_TITLES, SEEKERS } from "../../../scripts/staging-sample-homes.mjs";
import { mentionsContactDetails } from "../contact-details";
import { photoUrl } from "../photos";

describe("invented members and homes on staging", () => {
  it("keep to the limits real posts have and show bundled photos", () => {
    for (const { home, name } of HOSTS) {
      expect(name.length).toBeLessThanOrEqual(16);
      expect(home.title.length).toBeLessThanOrEqual(70);
      expect(home.summary.length).toBeLessThanOrEqual(160);
      expect(mentionsContactDetails(home.description)).toBe(false);
      for (const key of home.photos) {
        expect(existsSync(`public/${key}`), key).toBe(true);
        expect(photoUrl(key)).toBe(`/${key}`);
      }
    }
    for (const { search } of SEEKERS) expect(mentionsContactDetails(search.note)).toBe(false);
    for (const title of Object.values(SEARCH_TITLES)) expect(mentionsContactDetails(title) || [...title].length > 50).toBe(false);
  });

  it("never read like test data", () => {
    expect(JSON.stringify([HOSTS, SEEKERS].map(people => people.map(({ id, ...shown }) => ({ ...shown, id: id.length })))))
      .not.toMatch(/staging|\bdemo\b|\btest\b|\bsample\b|fictional/i);
  });
});
