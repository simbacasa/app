import Link from "next/link";
import { notFound } from "next/navigation";
import { ListingForm } from "@/components/listing-form";
import { boxAround } from "@/lib/geo";
import { emptyPropertyDetails } from "@/lib/property-details";
import type { ListingDraft } from "@/lib/listing-draft";

const berlin = {
  name: "Berlin", label: "Berlin, Germany", country: "DE",
  lat: 52.52, lng: 13.405, bbox: boxAround(52.52, 13.405), providerId: "osm:R:62422",
};

const extraction: ListingDraft = {
  title: "Sunny room near the canal", description: "A quiet room in Kreuzberg, a short walk from cafés and the U-Bahn.",
  reviewExcerpts: [], city: "Berlin", neighbourhood: "Kreuzberg",
  fixedStayEuros: null, priceNightEuros: null, priceWeekEuros: null, priceMonthEuros: 650,
  propertyDetails: emptyPropertyDetails, utilitiesIncluded: true, utilityStatus: "included",
  mandatoryCosts: "None", depositEuros: null, roomType: "shared", flatmateCount: null, maxGuests: 1,
  flintaOnly: null, anmeldung: null, petsAllowed: null, periods: [], minNights: null, maxNights: null,
};

export default async function OfferLocationReview({ searchParams }: { searchParams: Promise<{ mode?: string }> }) {
  if (process.env.NODE_ENV !== "development" || process.env.VERCEL_ENV === "production") notFound();
  const { mode } = await searchParams;
  return <section className="mx-auto max-w-3xl space-y-4 p-4">
    <h1 className="v6-h2">Offer location preview</h1>
    <p className="text-sm">{mode === "ai" ? "Synthetic Claude response for local review. Confirm the city before continuing." : "Fictional offer for local review."}</p>
    <nav className="flex flex-wrap gap-4" aria-label="Location preview">
      <Link className="v6-link" href="?mode=district">City and neighbourhood</Link>
      <Link className="v6-link" href="?mode=city">City only</Link>
      <Link className="v6-link" href="?mode=ai">AI-assisted draft</Link>
    </nav>
    <ListingForm key={mode} locationReview={mode === "ai" ? { draft: extraction }
      : { place: berlin, neighbourhood: mode === "city" ? "" : "Kreuzberg" }} />
  </section>;
}
