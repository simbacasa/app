import { neighbourhoodFitReason } from "@/lib/neighbourhood-fit";
import { matchConfirmationReasons } from "@/lib/match-certainty";
import Link from "next/link";
import type { OnCards, OnCount } from "@/components/explore/homes-results";
import { runOpenEndedSearch, type OpenEndedFilters } from "@/lib/search";
import type { HousingRequest } from "@/lib/requests";
import { formatOpenEnded } from "@/lib/open-ended-availability";
import { approximatePrices, formatAdvertisedPrice } from "@/lib/accommodation-cost";
import { photoUrl } from "@/lib/photos";
import { coverPosition } from "@/lib/property-details";

export async function OpenEndedMatches({ request, locale, filters, browsing = false, onCount, onCards }: { onCount?: OnCount; onCards?: OnCards; request: HousingRequest; locale: "en" | "de"; filters?: OpenEndedFilters; browsing?: boolean }) {
  const matches = await runOpenEndedSearch(request, { filters });
  onCount?.(matches.length, 0);
  // Explore has the full cards of these homes already.
  if (onCards) {
    onCards(matches.map(home => ({ key: home.id, card: null })));
    return null;
  }
  return <section className="mt-6">
    <h2 className="v6-h2">Homes with no fixed end date</h2>
    {browsing && <p className="mt-2 text-sm text-ink-muted">{locale === "de" ? "Treffer für deine aktuellen Filter" : "Matches for your current filters"}</p>}
    <p className="mt-2 text-sm text-ink-muted">These homes could fit your arrival and minimum stay. Agree the dates and costs directly with the host.</p>
    {!matches.length && <p className="mt-3 text-sm text-ink-muted">No open-ended offers match these details yet.</p>}
    <ul className="mt-3 space-y-3">
      {matches.map(home => <li key={home.id} className="border border-line bg-paper p-3">
        <Link href={`/listing/${home.id}${locale === "de" ? "?lang=de" : ""}`} className="flex items-start gap-3 hover:underline">
          {home.cover && <img src={photoUrl(home.cover, 400)} alt="" style={{ objectPosition: coverPosition(home.coverFraming) }} className="aspect-[4/3] w-20 shrink-0 border-4 border-paper object-cover sm:w-28" />}
          <div className="min-w-0">
            <h3 className="public-card-title text-petrol">{home.title}</h3>
            <p className="text-sm">{home.location}{!home.amounts.swapOnly && ` · ${formatOpenEnded(home.startDay, home.minimumNights > 1 ? home.minimumNights : null, locale)}`}</p>
            <p className="text-sm font-medium">{formatAdvertisedPrice({ ...home.amounts, openEndedStartDay: home.startDay }, home.currency, locale, true)}{home.searchCurrency && <span className="font-normal text-ink-muted"> ({approximatePrices(home.amounts, home.searchCurrency, locale, true).join(" · ")})</span>}</p>
            {neighbourhoodFitReason(home.neighbourhoodFit, locale) && <p className="text-sm text-ink-muted">{neighbourhoodFitReason(home.neighbourhoodFit, locale)}</p>}
            {home.capacityUnknown && <p className="text-sm text-ink-muted">{matchConfirmationReasons(0, true, locale)[0]}</p>}
            {home.budgetFit === "over" && <p className="text-sm text-ink-muted">The price is above your budget.</p>}
            {home.budgetFit === "unknown" && request.maxBudgetCents !== null && <p className="text-sm text-ink-muted">We couldn’t fully compare the price with your budget.</p>}
          </div>
        </Link>
      </li>)}
    </ul>
  </section>;
}
