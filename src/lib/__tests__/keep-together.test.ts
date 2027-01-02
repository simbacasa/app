import { describe, expect, it } from "vitest";
import { keepTogether } from "../keep-together";

describe("keepTogether", () => {
  it("ties small words to the next one", () => {
    expect(keepTogether("Quiet room off the courtyard, Mitte")).toBe("Quiet room off\u00a0the\u00a0courtyard, Mitte");
    expect(keepTogether("Zimmer mit Blick auf den Park")).toBe("Zimmer mit\u00a0Blick auf\u00a0den\u00a0Park");
  });
  it("leaves long words free to wrap, and everything else alone", () => {
    expect(keepTogether("Wohnung mit Gemeinschaftsgarten")).toBe("Wohnung mit Gemeinschaftsgarten");
    expect(keepTogether("Loft in")).toBe("Loft in");
    expect(keepTogether("Garden flat")).toBe("Garden flat");
  });
  it("lets a group too long for a narrow column break between its words, not inside one", () => {
    expect(keepTogether("Sunny flat in Graça, close to the viewpoint", 15)).toBe("Sunny flat in\u00a0Graça, close to the\u00a0viewpoint");
    expect(keepTogether("Flat next to Viktoriapark", 15)).toBe("Flat next to\u00a0Viktoriapark");
  });
});
