import { describe, expect, it } from "vitest";
import { groupMembershipHistory } from "../hq-membership-history";

const older = new Date("2026-12-01T10:00:00Z");
const newer = new Date("2026-12-24T11:00:00Z");

describe("HQ contract history", () => {
  it("keeps a historical invoice-linked withdrawal and its confirmation with the original subscription", () => {
    const groups = groupMembershipHistory([
      { id: 2, externalRef: "renewal:sub_current:in_current", startsAt: newer },
      { id: 1, externalRef: "renewal:sub_previous:in_previous", startsAt: older },
    ], [{ id: "withdrawal", contractRef: "in_previous", submittedAt: newer }],
    [{ key: "contract:sub_previous", periodAt: older }]);

    expect(groups.map(group => [group.reference, group.payments.map(p => p.id), group.declarations.map(d => d.id),
      group.confirmations.map(c => c.key)])).toEqual([
      ["sub_current", [2], [], []],
      ["sub_previous", [1], ["withdrawal"], ["contract:sub_previous"]],
    ]);
  });

  it("preserves checkout references, unknown declarations and distinct grants with the same date", () => {
    const groups = groupMembershipHistory([
      { id: 3, externalRef: "cs_test_checkout", startsAt: older },
      { id: 4, externalRef: null, startsAt: older },
      { id: 5, externalRef: null, startsAt: older },
    ], [
      { id: "checkout", contractRef: "cs_test_checkout", submittedAt: older },
      { id: "unmatched", contractRef: "sub_missing", submittedAt: older },
    ], []);
    expect(groups.map(group => [group.key, group.declarations.map(d => d.id)])).toEqual([
      ["contract:cs_test_checkout", ["checkout"]],
      ["payment:4", []],
      ["payment:5", []],
      ["contract:sub_missing", ["unmatched"]],
    ]);
  });
});
