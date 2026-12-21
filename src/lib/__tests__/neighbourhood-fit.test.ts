import { expect, it } from "vitest";
import { neighbourhoodFit, neighbourhoodFitReason } from "../neighbourhood-fit";

it("treats a city-wide search as location-compatible without a district", () => {
  expect(neighbourhoodFit([], null, "Berlin")).toBe("preferred");
});

it("accepts either preferred district, without assuming that Berlin means a district", () => {
  const preferred = ["Kreuzberg, Berlin", "Neukölln"];
  expect(neighbourhoodFit(preferred, "KREUZBERG", "Berlin")).toBe("preferred");
  expect(neighbourhoodFit(preferred, " Neukölln ", "Berlin")).toBe("preferred");
  expect(neighbourhoodFit(preferred, "Berlin", "Berlin")).toBe("unknown");
  expect(neighbourhoodFit(preferred, null, "Potsdam")).toBe("unknown");
  expect(neighbourhoodFit(preferred, "Babelsberg", "Potsdam")).toBe("outside");
  expect(neighbourhoodFitReason("outside")).toContain("Outside");
});
