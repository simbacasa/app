import { totalBudgetForStay } from "./pricing";
/**
 * A member's own search post as a home search: the results page link that
 * ranks homes by fit with it ("Sorted by fit with your search").
 */
import { requestPeriods } from "./request-periods";
import type { Block } from "./matching";
import { fromDayNumber, todayInBerlin } from "./dates";
import { boxAround } from "./geo";
import type { HousingRequest } from "./requests";

type Own = Pick<HousingRequest, "id" | "city" | "country" | "cityLat" | "cityLng" | "checkIn" | "checkOut"
  | "guests" | "maxBudgetCents" | "budgetPeriod" | "roomType" | "flintaOnly" | "needsAnmeldung" | "withPets"> & Partial<Pick<HousingRequest, "currency" | "flexibleDuration" | "requestedPeriods" | "budgetStartDay" | "budgetEndDay" | "preferredAmenities">>;

export function ownSearchQuery(r: Own, period?: Block): URLSearchParams {
  const dates = period ?? requestPeriods(r).find(block => block.endDay > todayInBerlin());

  const b = boxAround(r.cityLat, r.cityLng);
  const q = new URLSearchParams({
    place: r.city, city: r.city, country: r.country,
    lat: String(r.cityLat), lng: String(r.cityLng),
    bbox: [b.south, b.west, b.north, b.east].map((n) => n.toFixed(4)).join(","),
    checkIn: fromDayNumber(dates?.startDay ?? r.checkIn),
    guests: String(r.guests),
  });
  if (r.checkOut !== null) q.set("checkOut", fromDayNumber(dates?.endDay ?? r.checkOut));
  const total = r.flexibleDuration ? r.maxBudgetCents ?? undefined : dates && totalBudgetForStay(r, { checkIn: dates.startDay, checkOut: dates.endDay });
  if (r.maxBudgetCents !== null && r.budgetPeriod && (r.budgetPeriod !== "total" || total !== undefined)) {
    q.set("maxPrice", String(r.maxBudgetCents / 100));
    q.set("budgetUnit", r.budgetPeriod);
    if (r.currency) q.set("budgetCurrency", r.currency);
  }
  if (r.roomType !== "either") q.set("roomType", r.roomType);
  if (r.flintaOnly) q.set("flintaOnly", "1");
  if (r.needsAnmeldung) q.set("anmeldung", "1");
  if (r.withPets) q.set("pets", "1");
  if (r.preferredAmenities?.length) q.set("amenities", r.preferredAmenities.join("|"));
  q.set("mine", String(r.id));
  return q;
}
