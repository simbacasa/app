import { describe, expect, it } from "vitest";
import { drawReferenceMotion, drawReferenceScene, isReferenceScene, referencePathHeight } from "./reference-scenes";
import type { PixelBox } from "./city-cultural-art";

function record(draw: (box: PixelBox) => void) {
  const commands: unknown[][] = [];
  draw((...command) => commands.push(command));
  return JSON.stringify(commands);
}

describe("NoticeGlobe reference postcards", () => {
  it("uses six distinct compositions and terrain paths", () => {
    const cities = ["Berlin", "Naples", "Kyoto", "Bali", "New York", "Rio"] as const;
    expect(cities.every(isReferenceScene)).toBe(true);
    expect(isReferenceScene("Porto")).toBe(false);
    expect(new Set(cities.map(city => record(box => drawReferenceScene(box, city, "day", "spring", true)))).size).toBe(6);
    expect(referencePathHeight("Naples", 95)).toBeGreaterThan(referencePathHeight("Naples", 15));
    expect(referencePathHeight("Bali", 95)).toBeLessThan(referencePathHeight("Bali", 15));
  });

  it("adds season and night detail without forcing snow onto a tropical scene", () => {
    expect(record(box => drawReferenceScene(box, "Kyoto", "day", "spring", true)))
      .not.toBe(record(box => drawReferenceScene(box, "Kyoto", "day", "winter")));
    const baliDry = record(box => drawReferenceMotion(box, "Bali", "night", "dry", 2600));
    const baliWinter = record(box => drawReferenceMotion(box, "Bali", "night", "winter", 2600));
    const kyotoWinter = record(box => drawReferenceMotion(box, "Kyoto", "night", "winter", 2600));
    expect(baliWinter).toBe(baliDry);
    expect(kyotoWinter).toContain("#e4e9db");
  });
});
