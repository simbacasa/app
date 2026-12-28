import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, it, expect } from "vitest";
import { PutBackRefusal } from "@/components/post-limit-notice";
import { OfferCityLimitError } from "../post-limits";
import { TOO_MANY_LISTINGS, MAX_ACTIVE_LISTINGS } from "../listing-rules";
import { TOO_MANY_SEARCHES, MAX_ACTIVE_SEARCHES } from "../request-rules";

describe("post limit messages", () => {
  it("talk about homes for offers and searches for searches, never mixing them", () => {
    expect(MAX_ACTIVE_LISTINGS).toBe(2);
    expect(MAX_ACTIVE_SEARCHES).toBe(2);
    expect(TOO_MANY_LISTINGS).toContain("two homes online");
    expect(TOO_MANY_SEARCHES).toContain("two searches online");
  });

  it("say what to do when a home can't go back online because of another one in the same city", () => {
    const html = renderToStaticMarkup(createElement(PutBackRefusal, { kind: "offer", failure: { error: new OfferCityLimitError().message } }));
    expect(html).toContain("You already have a home online in this city.");
    expect(html).toContain("pause the other one first");
  });
});
