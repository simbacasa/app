import { expect, it } from "vitest";
import { hqActionLabel, hqNoticeLabel, hqPostKeyLabel, hqReasonLabel } from "../hq-labels";

it("puts stored HQ names in plain words", () => {
  expect(hqActionLabel("approve-and-welcome:requested")).toBe("Approved application and ID (started)");
  expect(hqActionLabel("some-new_action")).toBe("Some new action");
  expect(hqNoticeLabel("launch-transition:2026-12-27:after")).toBe("Free posting has ended");
  expect(hqPostKeyLabel("search:5")).toBe("Home search #5");
  expect(hqPostKeyLabel("digest:20261219")).toBe("Summary for the group");
  expect(hqReasonLabel('{"reason":"scam","notes":"Seen elsewhere"}')).toBe("Suspected scam or fake listing · Seen elsewhere");
  expect(hqReasonLabel("Short answer")).toBe("Short answer");
});
