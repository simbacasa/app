/**
 * A member's own search post as a home search: the results page link that
 * ranks homes by fit with it ("Sorted by fit with your search").
 */
import { fromDayNumber } from "./dates";
import { boxAround } from "./geo";
import type { HousingRequest } from "./requests";

type Own = Pick<HousingRequest, "id" | "city" | "country" | "cityLat" | "cityLng" | "checkIn" | "checkOut"
  | "guests" | "maxBudgetCents" | "budgetPeriod" | "roomType" | "flintaOnly" | "needsAnmeldung" | "withPets">;

export function ownSearchQuery(r: Own): URLSearchParams {
  const b = boxAround(r.cityLat, r.cityLng);
  const q = new URLSearchParams({
    place: r.city, city: r.city, country: r.country,
    lat: String(r.cityLat), lng: String(r.cityLng),
    bbox: [b.south, b.west, b.north, b.east].map((n) => n.toFixed(4)).join(","),
    checkIn: fromDayNumber(r.checkIn), checkOut: fromDayNumber(r.checkOut),
    guests: String(r.guests),
  });
  if (r.maxBudgetCents !== null && r.budgetPeriod) {
    q.set("maxPrice", String(Math.round(r.maxBudgetCents / 100)));
    q.set("budgetUnit", r.budgetPeriod);
  }
  if (r.roomType !== "either") q.set("roomType", r.roomType);
  if (r.flintaOnly) q.set("flintaOnly", "1");
  if (r.needsAnmeldung) q.set("anmeldung", "1");
  if (r.withPets) q.set("pets", "1");
  q.set("mine", String(r.id));
  return q;
}
