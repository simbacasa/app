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
});
