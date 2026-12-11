import { describe, expect, it } from "vitest";
import { readUtilityStatus, telegramMandatoryCosts } from "../utilities";

describe("utilities disclosures", () => {
  it("uses explicit states and preserves unknown legacy utilities", () => {
    expect(readUtilityStatus("partly_included", false)).toBe("partly_included");
    expect(readUtilityStatus(undefined, true)).toBe("included");
    expect(readUtilityStatus(undefined, false)).toBe("not_included");
    expect(readUtilityStatus(null, null)).toBeNull();
  });

  it("shares only a clear amount or a reference to the listing", () => {
    expect(telegramMandatoryCosts("None")).toBe("No mandatory additional costs");
    expect(telegramMandatoryCosts("Electricity at €20 per week. Collect keys at 12 Sample Street."))
      .toBe("Mandatory additional costs: €20 per week. Details on the listing.");
    expect(telegramMandatoryCosts("Between €20–€40, ask me")).toBe("See listing for mandatory additional costs");
    expect(telegramMandatoryCosts(null)).toBeNull();
  });
});
