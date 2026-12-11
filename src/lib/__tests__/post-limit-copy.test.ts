import { describe, it, expect } from "vitest";
import { TOO_MANY_LISTINGS, MAX_ACTIVE_LISTINGS } from "../listing-rules";
import { TOO_MANY_SEARCHES, MAX_ACTIVE_SEARCHES } from "../request-rules";

describe("post limit messages", () => {
  it("talk about homes for offers and searches for searches, never mixing them", () => {
    expect(MAX_ACTIVE_LISTINGS).toBe(2);
    expect(MAX_ACTIVE_SEARCHES).toBe(2);
    expect(TOO_MANY_LISTINGS).toContain("edit or close an existing offer");
    expect(TOO_MANY_SEARCHES).toContain("edit or close an existing search");
  });
});
