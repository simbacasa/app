import { PreviewContactRow } from "@/components/member-contact-row";
import { explorePublishingCopy } from "@/lib/explore-copy";
import { PublishInvitation } from "@/components/explore/publish-invitation";
import { noticeboardNeighbourhood, noticeboardScope } from "@/lib/noticeboard-search";
import { postPrefillQuery } from "@/lib/post-prefill";
import Link from "next/link";
import { canSeeNames } from "@/lib/access";
import { HomeSearchCard } from "@/components/home-search-card";
import { PeopleSummary } from "@/components/search-summary";
import { ProgressiveList } from "@/components/progressive-list";
import { currencyFor } from "@/lib/currency";
import { formatRange, toDayNumber } from "@/lib/dates";
import { byFit, criteriaForListing, matchPeople, type PeopleCriteria, type PeopleMatch } from "@/lib/people-search";
import { FitMeter, FitReasons } from "@/components/listing-card";
import { getListingsByHost } from "@/lib/listings";
import { currentUser } from "@/lib/session";
import { formatRate, isPricePeriod } from "@/lib/pricing";
import { listMemberSearches, REQUEST_ROOM_LABEL, type HousingRequest } from "@/lib/requests";

type Raw = Record<string, string | string[] | undefined>;
type Row = Awaited<ReturnType<typeof listMemberSearches>>[number];
type Flat = HousingRequest & { member: Row["member"] };

function str(v: string | string[] | undefined): string | null {
  return typeof v === "string" && v !== "" ? v : null;
}

function day(v: string | null): number | null {
  if (!v) return null;
  try { return toDayNumber(v); } catch { return null; }
}

/** The host's side of the search fields, from the URL. */
export function peopleCriteria(raw: Raw): PeopleCriteria {
  const checkIn = day(str(raw.checkIn));
  const checkOut = day(str(raw.checkOut));
  const dates = checkIn !== null && checkOut !== null && checkOut > checkIn;
  const lat = Number(raw.lat);
  const lng = Number(raw.lng);
  const city = str(raw.city);
  const price = Number(raw.maxPrice);
  const unit = str(raw.budgetUnit);
  const roomType = str(raw.roomType);
  const guests = Number(raw.guests);
  return {
    checkIn: dates ? checkIn : null,
    checkOut: dates ? checkOut : null,
    guests: Number.isInteger(guests) && guests >= 1 ? guests : null,
    near: city && Number.isFinite(lat) && Number.isFinite(lng) && raw.lat && raw.lng ? { lat, lng } : null,
    // A price is in the place's currency, so it needs a place, as on Places.
    priceCents: city && price > 0 ? Math.round(price * 100) : null,
    pricePeriod: isPricePeriod(unit) ? unit : "night",
    currency: city ? currencyFor(str(raw.country)) : null,
    roomType: roomType === "whole_flat" || roomType === "shared" ? roomType : null,
  };
}

/** The member's homes that are up and still have free dates, newest first. */
async function ownOffers(userId: string) {
  return (await getListingsByHost(userId)).filter((l) => l.status === "published" && !l.expired && l.blocks.length > 0);
}

/**
 * Who's looking: members' open home searches, for hosts. Filters are the
 * host's own fields. A member with a home up sees everyone ranked by fit
 * with it, with the meter; "Newest" or their own filters switch that off.
 * Signed-in people see the whole search; names and getting in touch are for members.
 */
export async function PeopleResults({ raw }: { raw: Raw }) {
  const viewer = await currentUser().catch(() => null);
  const canSeePeople = canSeeNames(viewer); // names only; the search itself is for anyone signed in
  const scope = noticeboardScope(raw);
  const urlCriteria = peopleCriteria({ ...raw, city: raw.city ?? (scope.city || undefined) });
  const filtered = Boolean(urlCriteria.checkIn != null || urlCriteria.near || urlCriteria.priceCents != null
    || urlCriteria.roomType || (urlCriteria.guests && urlCriteria.guests > 1));

  // Ranked by fit with the member's own home, unless they filter or ask for newest.
  const offers = viewer && !filtered && (raw.sort === "fit" || typeof raw.offer === "string") ? await ownOffers(viewer.id).catch(() => []) : [];
  const offer = offers.find((l) => String(l.id) === str(raw.offer)) ?? offers[0] ?? null;
  const c = offer ? criteriaForListing(offer) : urlCriteria;

  const rows: Flat[] = (await listMemberSearches()).map(({ request, member }) => ({ ...request, member }));
  const selectedAreas = new Set(scope.districts.map(noticeboardNeighbourhood));
  const candidates = rows.filter((r) => r.seekerId !== viewer?.id
    && (!scope.city || r.city.toLowerCase() === scope.city.toLowerCase())
    && (!scope.country || r.country === scope.country)
    && (!selectedAreas.size || !r.areas.length || r.areas.some((area) => selectedAreas.has(noticeboardNeighbourhood(area)))));
  const { exact, near } = matchPeople(candidates, c);
  const dated = c.checkIn != null && c.checkOut != null;
  const nights = dated ? c.checkOut! - c.checkIn! : 0;
  const place = str(raw.city) ?? (scope.area || scope.city || null);
  const ranked = offer ? byFit([...exact, ...near]) : exact;
  // Nothing to filter or rank by: Explore shows its newest-first board.
  if (!filtered && !offer) return null;

  const urlQuery = new URLSearchParams(Object.entries(raw).filter((e): e is [string, string] => typeof e[1] === "string")).toString();
  const card = ({ request: r, reasons, fit }: PeopleMatch<Flat>, meter: boolean) => (
    <div key={r.id} className="pt-4">
      {(meter || reasons.length > 0) && (
        <div className="mb-2">
          {meter && <FitMeter percent={fit} compact />}
          <FitReasons reasons={reasons} />
        </div>
      )}
      <HomeSearchCard href={filtered && !offer ? `/requests/${r.id}?${new URLSearchParams({ fromPeople: `/search/people?${urlQuery}` })}` : `/requests/${r.id}`} member={canSeePeople ? r.member : undefined}
        footer={<PreviewContactRow kind="search" listingId={r.id} member={r.member} viewer={viewer} locale={raw.lang === "de" ? "de" : "en"} />}
        city={r.city} checkIn={r.checkIn} checkOut={r.checkOut} guests={r.guests}
        roomLabel={REQUEST_ROOM_LABEL[r.roomType]} areas={r.areas}
        note={viewer ? r.note : null}
        budget={r.maxBudgetCents !== null && r.budgetPeriod ? formatRate(r.maxBudgetCents, r.budgetPeriod, r.currency) : null} />
    </div>
  );

  const copy = explorePublishingCopy[raw.lang === "de" ? "de" : "en"];
  return (
    <div className="max-w-3xl pt-2 pb-10 md:pt-5">
      <p className="text-sm text-ink-muted md:hidden">{copy.resultsCount("people", offer ? ranked.length : exact.length + near.length)}</p>

      {/* The host's filters: the form until there are some, then one line to edit them. */}
      {filtered ? (
        <div className="mt-2 md:mt-5">
          <PeopleSummary
            line1={`${place ?? "Anywhere"} · ${urlCriteria.checkIn != null && urlCriteria.checkOut != null ? formatRange(urlCriteria.checkIn, urlCriteria.checkOut) : "any dates"}`}
            line2={[
              `room for ${urlCriteria.guests ?? 1}`,
              urlCriteria.priceCents != null && urlCriteria.currency ? `your price ${formatRate(urlCriteria.priceCents, urlCriteria.pricePeriod ?? "night", urlCriteria.currency)}` : "any price",
              urlCriteria.roomType === "whole_flat" ? "whole flat" : urlCriteria.roomType === "shared" ? "room in a shared flat" : "any type",
            ].join(" · ")} />
        </div>
      ) : (
        <div className="mt-2 md:mt-5">
          <PeopleSummary line1="Any place · any dates" line2="Add the dates and price you have free" />
        </div>
      )}

      <section aria-labelledby="people-fit" className="mt-8">
        {offer ? (
          <div className="mb-4 border-y border-dashed border-line-strong py-3 text-sm">
            <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
              <span className="text-ink">Sorted by fit with your home: <strong className="font-medium">{offer.title}</strong></span>
            </div>
            {offers.length > 1 && (
              <details className="mt-1">
                <summary className="v6-link inline-flex min-h-9 cursor-pointer items-center">Another of your homes</summary>
                <ul className="mt-1 space-y-1">
                  {offers.filter((l) => l.id !== offer.id).map((l) => (
                    <li key={l.id}><Link href={`/explore?tab=people&offer=${l.id}`} className="v6-link">{l.title}</Link></li>
                  ))}
                </ul>
              </details>
            )}
          </div>
        ) : null}
        <h2 id="people-fit" className="v6-h2">
          {offer
            ? ranked.length === 0 ? "Nobody's search fits your home yet." : `${ranked.length} ${ranked.length === 1 ? "person" : "people"} near your dates.`
            : !filtered
            ? exact.length === 0 ? "No open home searches yet." : `${exact.length} ${exact.length === 1 ? "member is" : "members are"} looking.`
            : exact.length === 0 ? place ? copy.noMatches("people", place) : "Nobody fits that exactly."
            : `${exact.length} ${exact.length === 1 ? "person fits" : "people fit"}.`}
        </h2>
        <p className="mt-1.5 max-w-prose text-sm text-ink-muted">
          {offer
            ? `Best fit first, for ${formatRange(c.checkIn!, c.checkOut!)} in ${offer.city}. Each one says what doesn't fit.`
            : !filtered ? "Newest first."
            : exact.length === 0 ? null
            : <>{dated ? `Their whole stay is inside ${formatRange(c.checkIn!, c.checkOut!)}, ${nights} ${nights === 1 ? "night" : "nights"}` : "Their search fits what you entered"}
                {place ? `, looking in or near ${place}` : ""}.</>}
        </p>
        {ranked.length === 0 && !offer && (
          <PublishInvitation kind="offer" prefill={postPrefillQuery({ ...raw, city: raw.city ?? (scope.city || undefined) })}
            locale={raw.lang === "de" ? "de" : "en"} />
        )}
        {ranked.length > 0 && (
          <div className="mt-4 space-y-5"><ProgressiveList noun="people">{ranked.map((m) => card(m, Boolean(offer)))}</ProgressiveList></div>
        )}
      </section>

      {!offer && near.length > 0 && (
        <section aria-labelledby="people-close" className="mt-8 border-t border-dashed border-line-strong pt-5">
          <h2 id="people-close" className="text-[1.0625rem] font-medium">Not quite, but close</h2>
          <p className="mt-1 max-w-prose text-sm text-ink-muted">
            Best fit first. Each one says what doesn&apos;t fit; plans are sometimes flexible, so it can be worth asking.
          </p>
          <div className="mt-4 space-y-5">
            <ProgressiveList initial={5} step={5} noun="near matches">{byFit(near).map((m) => card(m, true))}</ProgressiveList>
          </div>
        </section>
      )}
    </div>
  );
}
