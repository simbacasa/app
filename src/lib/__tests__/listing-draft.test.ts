import { describe, expect, it } from "vitest";
import { prepareDraftDescription, redactListingContactDetails } from "../listing-draft";

describe("redactListingContactDetails", () => {
  it("removes common contact details while preserving dates and prices", () => {
    const post = "4–25 Jan 2027, €750. Email anna@example.org or see https://example.org/anna. Telegram @anna_b or +49 170 1234567.";
    const cleaned = redactListingContactDetails(post);
    expect(cleaned).toContain("4–25 Jan 2027, €750.");
    expect(cleaned).not.toMatch(/anna@example|example\.org|@anna_b|1234567/);
  });
});

describe("prepareDraftDescription", () => {
  it("preserves source details in the description and flags them once for review", () => {
    const source = "Ich zeichne abends. Mein Budget liegt bei 650 Euro insgesamt.";
    const budget = "Mein Budget liegt bei 650 Euro insgesamt.";
    expect(prepareDraftDescription("Ich zeichne abends.", [budget, budget], source)).toEqual({
      description: source.replace(". Mein", ".\n\nMein"),
      excerpts: [budget],
    });
    expect(prepareDraftDescription(source, [budget], source).description).toBe(source);
  });

  it("rejects invented excerpts and excerpts containing redaction placeholders", () => {
    const source = "Keys on Sunday. Contact [handle removed].";
    expect(prepareDraftDescription("Keys on Sunday.", ["Keys on Monday.", "Contact [handle removed]."], source)).toEqual({
      description: "Keys on Sunday.",
      excerpts: [],
    });
  });
});
