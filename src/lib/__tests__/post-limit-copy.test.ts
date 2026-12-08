import { describe, it, expect } from "vitest";
import { TOO_MANY_LISTINGS, MAX_ACTIVE_LISTINGS } from "../listing-rules";
import { TOO_MANY_SEARCHES, MAX_ACTIVE_SEARCHES } from "../request-rules";

describe("post limit messages", () => {
  it("talk about homes for offers and searches for searches, never mixing them", () => {
    expect(TOO_MANY_LISTINGS).toContain(`${MAX_ACTIVE_LISTINGS} homes up at once`);
    expect(TOO_MANY_LISTINGS).toContain("Home searches don't count");
    expect(TOO_MANY_SEARCHES).toContain(`${MAX_ACTIVE_SEARCHES} searches up at once`);
    expect(TOO_MANY_SEARCHES).toContain("Homes you share don't count");
  });
});
