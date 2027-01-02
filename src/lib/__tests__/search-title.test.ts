import { expect, it } from "vitest";
import { searchCardTitle } from "../home-type-copy";
import { requestSchema } from "../validation";

const search = {
  checkIn: "2027-03-01", checkOut: "2027-04-01", datesFlexible: false, city: "Berlin", country: "DE", cityLat: 52.52, cityLng: 13.405,
  areas: [], note: null, roomType: "either", guests: 1, withChildren: false, withPets: false, maxBudgetCents: null,
  budgetPeriod: "month", needsAnmeldung: false, flintaOnly: false,
};
const title = (value: unknown) => requestSchema.safeParse({ ...search, title: value });

it("keeps a title in the seeker's own words and treats an empty one as none", () => {
  expect(title("  Quiet summer nest ").data?.title).toBe("Quiet summer nest");
  expect(title("   ").data?.title).toBeNull();
  expect(title(null).data?.title).toBeNull();
});

it("leaves the saved title alone when an older form doesn't send one", () => {
  expect(requestSchema.parse(search).title).toBeUndefined();
});

it("allows 50 characters and no contact details", () => {
  expect(title("x".repeat(50)).success).toBe(true);
  expect(title("x".repeat(51)).success).toBe(false);
  expect(title("Write to me @someone_here").success).toBe(false);
});

it("says what someone looks for and where without a title", () => {
  expect(searchCardTitle("whole_flat", "Berlin", "en")).toBe("Entire home in Berlin");
  expect(searchCardTitle("shared", "Berlin", "en")).toBe("Room in Berlin");
  expect(searchCardTitle("either", "Berlin", "en")).toBe("Room or home in Berlin");
});
