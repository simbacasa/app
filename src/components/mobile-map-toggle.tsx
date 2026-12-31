"use client";

import { IllustratedHomeOffer } from "@/components/illustrated-home-offer";
import { advertisedPrice } from "@/lib/accommodation-cost";
import { formatAdvertisedPrice } from "@/lib/accommodation-cost";

import { PixelIcon } from "@/components/brand/v2/analog";

import { ListingInfoIcon } from "@/components/listing-info-icon";
import { ListingPhotograph } from "@/components/listing-photograph";
import { coverPosition } from "@/lib/property-details";
import { listingDetailCopy } from "@/lib/listing-detail-copy";
import { homeTypeCopy } from "@/lib/home-type-copy";

import { pageScrollRegion } from "@/lib/app-scroll";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useExploreNavigate } from "@/components/explore/updates";
import { ListingsMap, type MapPin } from "./listings-map";
import { photoUrl } from "@/lib/photos";
import type { ResultListing } from "@/lib/search";
import type { NearMiss } from "@/lib/matching";
import { parseBbox } from "@/lib/bbox";

/**
 * Mobile map view: a quiet "Show on map" link above the results that opens a
 * full-screen map, with a card sliding up when a pin is tapped. (It used to
 * float over the results, where it covered cards and competed with Explore.)
 *
 * A phone has no room for a side-by-side map, and a permanently visible one
 * would halve the space for results — which are the main content here. So the
 * map is a mode you enter, the way Airbnb does it.
 */
export function MobileMapToggle({
  exact,
  nearMisses,
}: {
  exact: ResultListing[];
  nearMisses: (ResultListing & { near: NearMiss })[];
}) {
  const navigate = useExploreNavigate();
  const params = useSearchParams();
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<ResultListing | null>(null);

  const all = useMemo(() => [...exact, ...nearMisses], [exact, nearMisses]);

  // Memoised: a fresh array each render re-ran the map's marker effect, which
  // rebuilt and repainted every pin — wiping the selected styling the moment
  // it was applied.
  const pins: MapPin[] = useMemo(
    () => [
      ...exact.map((l) => toPin(l, false)),
      ...nearMisses.map((l) => toPin(l, true)),
    ],
    [exact, nearMisses],
  );

  // Stop the page behind the map from scrolling while it's open.
  useEffect(() => {
    if (!open) return;
    const region = pageScrollRegion();
    const previous = region.style.overflow;
    region.style.overflow = "hidden";
    return () => { region.style.overflow = previous; };
  }, [open]);

  // The hardware back button should close the map, not leave the results.
  useEffect(() => {
    if (!open) return;
    const onPop = (e: PopStateEvent) => { e.preventDefault(); setOpen(false); };
    window.history.pushState({ map: true }, "");
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [open]);

  // Closing with the button also removes the history entry opening it added,
  // so the browser's Back goes to the previous page, not to a closed map.
  const closeMap = () => {
    if (window.history.state?.map) window.history.back();
    else setOpen(false);
  };

  if (pins.length === 0) return null;

  if (!open) {
    return (
      <div className="lg:hidden -mt-1 mb-3 flex justify-end">
        <button type="button" onClick={() => setOpen(true)}
                className="inline-flex min-h-11 items-center gap-1.5 text-[0.9375rem] font-medium text-petrol underline-offset-4 hover:underline">
          <MapIcon />
          Show on map
        </button>
      </div>
    );
  }

  return (
    <div className="lg:hidden fixed inset-0 z-50 bg-paper">
      <ListingsMap
        pins={pins}
        className="size-full"
        area={parseBbox(params.get("bbox"))}
        selectedId={selected?.id ?? null}
        onPinClick={(id) => setSelected(all.find((l) => l.id === id) ?? null)}
        onSearchArea={(b) => {
          const next = new URLSearchParams(params);
          next.set("bbox", `${b.south},${b.west},${b.north},${b.east}`);
          // Replace the map's own history entry so Back returns to the results.
          setOpen(false);
          navigate(`/explore?${next}`, { replace: true });
        }}
      />

      <button
        type="button"
        onClick={closeMap}
        className="fixed bottom-[calc(1.5rem+env(safe-area-inset-bottom,0px))] left-1/2 -translate-x-1/2 z-10
                   btn bg-ink text-white shadow-lg px-5 py-2.5"
      >
        <ListIcon />
        List
      </button>

      {selected && (
        <SelectedCard listing={selected} searchUrl={`/search?${params}`} onClose={() => setSelected(null)} />
      )}
    </div>
  );
}

/** The card that slides up from the bottom when a pin is tapped. */
function SelectedCard({ listing, searchUrl, onClose }: { listing: ResultListing; searchUrl: string; onClose: () => void }) {
  return (
    <div className="fixed inset-x-3 bottom-[calc(5rem+env(safe-area-inset-bottom,0px))] z-20">
      <div className="card shadow-xl overflow-hidden relative">
        <button
          onClick={onClose}
          aria-label="Close"
          className="absolute top-2 right-2 z-10 size-7 grid place-items-center
                     rounded-full bg-surface/90 text-ink-soft shadow-sm"
        >
          ×
        </button>
        <Link href={{ pathname: `/listing/${listing.id}`, query: { fromSearch: searchUrl } }} className="flex gap-3 p-3">
          <div className="w-20 shrink-0 self-start rounded-lg bg-paper border border-line overflow-hidden">
            {listing.coverPhotoKey ? (
              <ListingPhotograph src={photoUrl(listing.coverPhotoKey, 400)} position={coverPosition(listing.coverFraming)} alt=""
                   className="block aspect-square w-full object-cover" />
            ) : (
              <IllustratedHomeOffer city={listing.city} country={listing.country} compact />
            )}
          </div>
          <div className="min-w-0 flex-1 pr-6">
            <h3 className="font-medium text-sm leading-snug line-clamp-2">{listing.title}</h3>
            <p className="mt-1 flex items-start gap-1 text-sm font-medium tabular-nums monetary-amount">
              <ListingInfoIcon name="money" />{formatAdvertisedPrice(listing, listing.currency, "en", true)}
            </p>
            <p className="flex flex-wrap items-center gap-x-2 text-xs text-ink-faint">
              {listing.maxGuests !== null && <span className="inline-flex items-center gap-1">
                <ListingInfoIcon name="capacity" /><span className="sr-only">{listingDetailCopy.en.sleepsHint} </span>{listingDetailCopy.en.sleeps(listing.maxGuests)}
              </span>}
              <span className="inline-flex items-center gap-1">
                <ListingInfoIcon name="home-type" />{homeTypeCopy.en.options[listing.roomType]}
              </span>
              {listing.roomType === "shared" && listing.flatmateCount ? <span className="inline-flex items-center gap-1">
                <ListingInfoIcon name="people" />shared with {listing.flatmateCount}
              </span> : null}
            </p>
          </div>
        </Link>
      </div>
    </div>
  );
}

function toPin(l: ResultListing, isNearMiss: boolean): MapPin {
  const price = advertisedPrice(l, l.currency);
  return {
    advertisedPrice: price.text, costQualification: price.qualification ?? undefined,
    id: l.id, lat: l.lat, lng: l.lng, title: l.title,
    pricePerNightCents: l.pricePerNightCents, fixedStayPrice: l.fixedStayPrice, currency: l.currency, isNearMiss,
  };
}

function MapIcon() {
  return <PixelIcon name="map" size={16} className="shrink-0" />;
}

function ListIcon() {
  return <PixelIcon name="list" size={16} className="shrink-0" />;
}
