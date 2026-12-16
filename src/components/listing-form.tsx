"use client";

import { redactPropertyAddress } from "@/lib/property-address";

import { trackLaunchEvent } from "@/lib/launch-analytics";

import { AccordionSummary } from "@/components/v6/accordion-summary";

import { MyPostsLink } from "@/components/my-posts-back";
import { withMyPostsOrigin } from "@/lib/my-posts-navigation";

import { homeTypeCopy } from "@/lib/home-type-copy";

import { readUtilityStatus, utilityLabels, utilityStatuses, type UtilityStatus } from "@/lib/utilities";

import { scrollPageToTop } from "@/lib/app-scroll";
import { TOO_MANY_LISTINGS } from "@/lib/listing-rules";
import { publishingGateFailed, publishingStep, reportPublishingIssue, type PublishingGateResponse, type PublishingSteps } from "@/lib/publishing-steps";

import type { PostPrefill } from "@/lib/post-prefill";
import { RetroError } from "@/components/v6/retro-error";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { homeOfferConfirmationsCopy } from "@/lib/home-offer-confirmations";
import { clearPublishingDraft, readPublishingDraft, savePublishingDraft } from "@/lib/membership-draft";
import { useRouter, useSearchParams } from "next/navigation";
import { PropertyDetailsFields } from "./property-details-fields";
import { amenityLabels, coverPosition, describeProperty, emptyPropertyDetails, type PropertyDetails } from "@/lib/property-details";
import { AvailabilityEditor } from "./availability-editor";
import { OfferNeighbourhood } from "./publishing-neighbourhoods";
import { daysToBlocks, periodsOverlap, type DatedPeriod } from "@/lib/availability";
import { PhotoCarousel } from "./photo-carousel";
import { PhotoUploader } from "./photo-uploader";
import { PlaceInput } from "./place-input";
import type { PlaceSuggestion } from "@/lib/geo";
import { areasFor, hasAnmeldung } from "@/lib/areas";
import { currencyFor, currencySymbol } from "@/lib/currency";
import { fromDayNumber, toDayNumber } from "@/lib/dates";
import { usePublishingExtraction } from "./use-publishing-extraction";
import { AIPublishingInput, type ClarificationItem } from "./ai-publishing-input";
import { countryName } from "@/lib/explore-locations";
import type { ListingDraft } from "@/lib/listing-draft";
import type { FullListing } from "@/lib/listings";
import { stayLengthLabel } from "@/lib/listing-rules";
import { formatRange } from "@/lib/dates";
import { photoUrl } from "@/lib/photos";
import { PeopleCounter } from "./people-counter";
import { PublishingSection as Section } from "./publishing-section";
import { StepBar, PreviewRow, PreviewNote } from "./v6/post-steps";

export function ListingForm({ existing, fromMyPosts, aiEnabled = false, prefill, wizard, onAdvance, locationReview }: {
  existing?: Omit<FullListing, "address" | "lat" | "lng" | "correctionBaseline">; aiEnabled?: boolean;
  /** Share a home's quick start, for a new post. */
  prefill?: PostPrefill;
  wizard?: PublishingSteps;
  onAdvance?: () => void;
  fromMyPosts?: string | null;
  locationReview?: { place?: PlaceSuggestion; draft?: ListingDraft; neighbourhood?: string };
}) {
  const start = existing ? undefined : prefill;
  const startPrice = (period: "night" | "week" | "month") =>
    start?.price?.period === period ? String(start.price.amount) : "";
  const router = useRouter();
  const de = useSearchParams().get("lang") === "de";

  const confirmations = homeOfferConfirmationsCopy[de ? "de" : "en"];
  const [personalHome, setPersonalHome] = useState(false);
  const [authorisedToRent, setAuthorisedToRent] = useState(false);
  const [title, setTitle] = useState(existing?.title ?? "");
  const [description, setDescription] = useState(existing?.description ?? "");
  const [summary, setSummary] = useState(existing?.summary ?? "");
  const [offerSwap, setOfferSwap] = useState(Boolean(existing?.swapDestination));
  const [swapDestination, setSwapDestination] = useState(existing?.swapDestination ?? "");
  const [addressCity, setAddressCity] = useState<PlaceSuggestion | null>(locationReview?.place ?? null);
  const [neighbourhood, setNeighbourhood] = useState(existing?.neighbourhood ?? locationReview?.neighbourhood ?? "");
  const [useExistingCity, setUseExistingCity] = useState(Boolean(existing));
  const selectedCity = addressCity ?? (useExistingCity && existing
    ? { name: existing.city, country: existing.country, providerId: undefined } : null);
  const availableAreas = selectedCity ? areasFor(selectedCity.name, selectedCity.country) : [];
  const publicLocation = selectedCity ? {
    city: selectedCity.name, country: selectedCity.country, providerId: selectedCity.providerId,
    neighbourhood: availableAreas.includes(neighbourhood) ? neighbourhood : null,
  } : undefined;

  const [cityHint, setCityHint] = useState(existing?.city ?? start?.city ?? locationReview?.place?.name ?? "");
  const validLocation = Boolean(publicLocation);
  const euros = (cents: number | null) => (cents === null ? "" : String(cents / 100));
  const [fixedStay, setFixedStay] = useState(existing?.fixedStayPrice ? euros(existing.fixedStayPrice.cents) : "");
  const [priceNight, setPriceNight] = useState(existing ? euros(existing.priceNightCents) : startPrice("night"));
  const [priceWeek, setPriceWeek] = useState(existing ? euros(existing.priceWeekCents) : startPrice("week"));
  const [priceMonth, setPriceMonth] = useState(existing ? euros(existing.priceMonthCents) : startPrice("month"));
  const [roomType, setRoomType] = useState(existing?.roomType ?? start?.roomType ?? "whole_flat");
  const [flatmateCount, setFlatmateCount] = useState(
    existing?.flatmateCount != null ? String(existing.flatmateCount) : "");
  const [maxGuests, setMaxGuests] = useState(existing?.maxGuests == null ? "" : String(existing.maxGuests));
  const [flintaOnly, setFlintaOnly] = useState(existing?.flintaOnly ?? false);
  const [anmeldung, setAnmeldung] = useState(existing?.anmeldung ?? false);
  // Null until a city is picked: Anmeldung is only offered in Germany.
  const [country, setCountry] = useState<string | null>(existing?.country ?? start?.country ?? locationReview?.place?.country ?? null);
  // Prices are in the currency of the place's country; euros until one is picked.
  const currency = currencyFor(country);
  const symbol = currencySymbol(currency);
  const currencyName = symbol === currency ? currency : `${currency} (${symbol})`;
  const [petsAllowed, setPetsAllowed] = useState(existing?.petsAllowed ?? false);
  const [propertyDetails, setPropertyDetails] = useState(existing?.propertyDetails ?? emptyPropertyDetails);
  const [utilityStatus, setUtilityStatus] = useState<UtilityStatus | null>(readUtilityStatus(existing?.utilityStatus, existing?.utilitiesIncluded));
  const [mandatoryCosts, setMandatoryCosts] = useState(existing?.mandatoryCosts ?? "");
  const [deposit, setDeposit] = useState(existing ? String(existing.depositCents / 100) : "0");
  const [showStayLimits, setShowStayLimits] = useState(Boolean(existing?.minNights || existing?.maxNights));
  const [minNights, setMinNights] = useState(existing?.minNights ? String(existing.minNights) : "");
  const [maxNights, setMaxNights] = useState(existing?.maxNights ? String(existing.maxNights) : "");
  const [photosBusy, setPhotosBusy] = useState(false);
  const [photoKeys, setPhotoKeys] = useState<string[]>(existing?.photoKeys ?? []);

  const [availabilityPeriods, setAvailabilityPeriods] = useState<DatedPeriod[]>(
    existing ? existing.blocks.map(({ startDay, endDay }) => ({ start: fromDayNumber(startDay), end: fromDayNumber(endDay) }))
      : start?.from != null && start.until != null ? [{ start: fromDayNumber(start.from), end: fromDayNumber(start.until) }] : [],
  );

  const apply = usePublishingExtraction({
    title, description, location: [cityHint, neighbourhood, addressCity], rates: [fixedStay, priceNight, priceWeek, priceMonth],
    propertyDetails, utilityStatus, mandatoryCosts, deposit, roomType, maxGuests, flintaOnly, anmeldung, petsAllowed,
    stay: { minNights, maxNights, showStayLimits }, availabilityPeriods,
  });

  function applyDraft(d: ListingDraft) {
    const eur = (n: number | null) => n === null ? "" : String(n);
    if (d.title) apply("title", d.title.slice(0, 120), setTitle);
    if (d.description) apply("description", d.description.slice(0, 4000), setDescription);
    if (d.city || d.neighbourhood) {
      apply("location", [d.city ?? cityHint, d.neighbourhood ?? neighbourhood, addressCity], () => {
        if (d.city && d.city.toLowerCase() !== selectedCity?.name.toLowerCase()) {
          setAddressCity(null);
          setUseExistingCity(false);
        }
        if (d.city) setCityHint(d.city);
        if (d.neighbourhood) setNeighbourhood(d.neighbourhood);
      });
    }
    const recurring = [d.priceNightEuros, d.priceWeekEuros, d.priceMonthEuros];
    const rates = d.fixedStayEuros !== null ? [eur(d.fixedStayEuros), "", "", ""]
      : recurring.some(rate => rate !== null) ? ["", ...recurring.map((rate, index) => rate === null
        ? [priceNight, priceWeek, priceMonth][index] : eur(rate))] : null;
    if (rates) apply("rates", rates, ([fixed, nightly, weekly, monthly]) => {
      setFixedStay(fixed); setPriceNight(nightly); setPriceWeek(weekly); setPriceMonth(monthly);
    });
    apply("propertyDetails", {
      ...propertyDetails,
      sizeSqm: d.propertyDetails.sizeSqm ?? propertyDetails.sizeSqm,
      bedrooms: d.propertyDetails.bedrooms ?? propertyDetails.bedrooms,
      furnishing: d.propertyDetails.furnishing ?? propertyDetails.furnishing,
      smoking: d.propertyDetails.smoking ?? propertyDetails.smoking,
      petPolicy: d.propertyDetails.petPolicy ?? propertyDetails.petPolicy,
      registrationPossible: d.anmeldung ?? propertyDetails.registrationPossible,
      floor: d.propertyDetails.floor ?? propertyDetails.floor,
      sharedLiving: d.propertyDetails.sharedLiving ?? propertyDetails.sharedLiving,
      amenities: [...new Set([...propertyDetails.amenities, ...d.propertyDetails.amenities])].filter(key =>
        key === "accessibleEntrance" || propertyDetails.featureFlags?.[key] !== false),
    }, setPropertyDetails);
    const extractedUtilities = readUtilityStatus(d.utilityStatus, d.utilitiesIncluded);
    if (extractedUtilities) apply("utilityStatus", extractedUtilities, setUtilityStatus);
    if (d.mandatoryCosts) apply("mandatoryCosts", d.mandatoryCosts.slice(0, 500), setMandatoryCosts);
    if (d.depositEuros !== null) apply("deposit", eur(d.depositEuros), setDeposit);
    if (d.roomType) apply("roomType", d.roomType, setRoomType);
    if (d.maxGuests !== null) apply("maxGuests", String(d.maxGuests), setMaxGuests);
    if (d.flintaOnly !== null) apply("flintaOnly", d.flintaOnly, setFlintaOnly);
    if (d.anmeldung !== null) apply("anmeldung", d.anmeldung, setAnmeldung);
    if (d.propertyDetails.petPolicy || d.petsAllowed !== null) {
      apply("petsAllowed", d.propertyDetails.petPolicy ? d.propertyDetails.petPolicy === "welcome" : d.petsAllowed === true, setPetsAllowed);
    }
    if (d.minNights || d.maxNights) apply("stay", {
      minNights: d.minNights === null ? minNights : eur(d.minNights),
      maxNights: d.maxNights === null ? maxNights : eur(d.maxNights),
      showStayLimits: true,
    }, limits => {
      setMinNights(limits.minNights); setMaxNights(limits.maxNights); setShowStayLimits(limits.showStayLimits);
    });
    if (d.periods.length) apply("availabilityPeriods", d.periods, setAvailabilityPeriods);
  }

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [needsPublishingAccess, setNeedsPublishingAccess] = useState(false);
  // New posts: details (stage 2), then a preview (stage 3) before publishing.
  // The fields stay mounted while previewing, so Back keeps everything.
  const flow = !existing;
  const [pagePreview, setPreview] = useState(false);
  const [rentUnit, setRentUnit] = useState<"night" | "week" | "month" | "total">("month");
  const [showOtherRates, setShowOtherRates] = useState(false);
  const [methodChosen, setMethodChosen] = useState(false);
  const [sourceText, setSourceText] = useState("");
  const [reviewExtraction, setReviewExtraction] = useState(Boolean(locationReview?.draft));
  const loadedReview = useRef(false);
  useEffect(() => {
    if (!locationReview?.draft || loadedReview.current) return;
    loadedReview.current = true;
    applyDraft(locationReview.draft);
  }, [locationReview]);
  const choosingMethod = !existing && (wizard ? wizard.entryVisible : aiEnabled && !methodChosen);
  function showEntry(visible: boolean) {
    if (wizard) wizard.setEntryVisible(visible);
    else setMethodChosen(!visible);
  }
  const preview = wizard ? wizard.step === 1 : pagePreview;
  const showStep = (next: boolean) => { setPreview(next); scrollPageToTop(); };

  useEffect(() => {
    const draft = readPublishingDraft(wizard?.ownerId);
    if (!draft || draft.path !== (wizard?.draftPath ?? location.pathname + location.search)) return;
    showEntry(false);
    const { values } = draft;
    setPersonalHome(values.personalHome === true);
    setAuthorisedToRent(values.authorisedToRent === true);
    if (typeof values.sourceText === "string") setSourceText(redactPropertyAddress(values.sourceText));
    if ("title" in values) setTitle(redactPropertyAddress(values.title as string));
    if ("description" in values) setDescription(redactPropertyAddress(values.description as string));
    if ("summary" in values) setSummary(redactPropertyAddress(values.summary as string));
    if ("offerSwap" in values) setOfferSwap(values.offerSwap as typeof offerSwap);
    if ("swapDestination" in values) setSwapDestination(values.swapDestination as typeof swapDestination);
    if ("addressCity" in values) setAddressCity(values.addressCity as typeof addressCity);
    if ("neighbourhood" in values) setNeighbourhood(values.neighbourhood as typeof neighbourhood);
    if ("fixedStay" in values) setFixedStay(values.fixedStay as string);
    if ("priceNight" in values) setPriceNight(values.priceNight as typeof priceNight);
    if ("priceWeek" in values) setPriceWeek(values.priceWeek as typeof priceWeek);
    if ("priceMonth" in values) setPriceMonth(values.priceMonth as typeof priceMonth);
    if ("roomType" in values) setRoomType(values.roomType as typeof roomType);
    if ("flatmateCount" in values) setFlatmateCount(values.flatmateCount as typeof flatmateCount);
    if ("maxGuests" in values) setMaxGuests(values.maxGuests as typeof maxGuests);
    if ("flintaOnly" in values) setFlintaOnly(values.flintaOnly as typeof flintaOnly);
    if ("anmeldung" in values) setAnmeldung(values.anmeldung as typeof anmeldung);
    if ("country" in values) setCountry(values.country as typeof country);
    if ("petsAllowed" in values) setPetsAllowed(values.petsAllowed as typeof petsAllowed);
    if ("propertyDetails" in values) setPropertyDetails(values.propertyDetails as PropertyDetails);
    if ("utilityStatus" in values || "utilitiesIncluded" in values) {
      setUtilityStatus(readUtilityStatus(values.utilityStatus as UtilityStatus | null, values.utilitiesIncluded as boolean | null));
    }
    if ("mandatoryCosts" in values) setMandatoryCosts(values.mandatoryCosts as typeof mandatoryCosts);
    if ("deposit" in values) setDeposit(values.deposit as typeof deposit);
    if ("minNights" in values) setMinNights(values.minNights as typeof minNights);
    if ("maxNights" in values) setMaxNights(values.maxNights as typeof maxNights);
    if ("showStayLimits" in values || "minNights" in values || "maxNights" in values) {
      const restored = typeof values.showStayLimits === "boolean" ? values.showStayLimits : Boolean(values.minNights || values.maxNights);
      setShowStayLimits(restored);
    }
    if ("photoKeys" in values) setPhotoKeys(values.photoKeys as typeof photoKeys);
    if (Array.isArray(values.availabilityPeriods)) setAvailabilityPeriods(values.availabilityPeriods as DatedPeriod[]);
    else if (Array.isArray(values.availableDays)) setAvailabilityPeriods(daysToBlocks(values.availableDays as number[]));
  }, []);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (locationReview) return;
    const issue = (id: string, message: string) => {
      const section = e.currentTarget.querySelector<HTMLElement>(`[id="${id}"]`)?.closest("details");
      if (section) section.open = true;
      if (!reportPublishingIssue(e.currentTarget, id, message)) setError(message);
    };
    setError(null);
    setNeedsPublishingAccess(false);
    if (choosingMethod) { setError("Choose how you’d like to enter your details."); return; }
    if (wizard && !preview && !publishingStep(e)) return;

    if (!validLocation) {
      issue("offer-city", "Choose a city from the suggestions.");
      return;
    }

    if ((!wizard || preview) && photosBusy) { issue("publishing-photos", "Wait for your photographs to finish uploading."); return; }
    if ((!wizard || preview) && !photoKeys.length) { issue("publishing-photos", "Add at least one photograph."); return; }

    if (!availabilityPeriods.length || availabilityPeriods.some(({ start, end }) => !start || !end || end <= start) || periodsOverlap(availabilityPeriods)) {
      issue("publishing-availability", "Enter complete availability periods that don’t overlap.");
      return;
    }
    if ((!existing || utilityStatus !== null || mandatoryCosts.trim()) &&
        (utilityStatus === null || !mandatoryCosts.trim())) {
      if (utilityStatus === null) issue("publishing-utilities", "Confirm whether utilities are included.");
      else issue("publishing-mandatory-costs", "Describe any mandatory costs, or enter None.");
      return;
    }
    if (fixedStay && (priceNight || priceWeek || priceMonth || availabilityPeriods.length !== 1)) {
      issue("publishing-rates", "A fixed total applies to one continuous period. Choose nightly, weekly or monthly rent for separate periods.");
      return;
    }
    if (!fixedStay && !priceNight && !priceWeek && !priceMonth) {
      issue("publishing-rates", "Give a price for at least one period.");
      return;
    }


    if (showStayLimits) {
      const validNights = (value: string) => !value || (/^\d+$/.test(value) && Number(value) >= 1 && Number.isSafeInteger(Number(value)) && Number(value) <= 2147483647);
      if (!validNights(minNights) || !validNights(maxNights)) {
        issue(!validNights(minNights) ? "minNights" : "maxNights", "Enter a positive whole number of nights.");
        return;
      }
      if (minNights && maxNights && Number(minNights) > Number(maxNights)) {
        issue("maxNights", "Maximum stay must be at least as long as minimum stay.");
        return;
      }
    }

    if (offerSwap && !swapDestination.trim()) {
      issue("swap-destination", "Enter a city or area where you'd like to stay.");
      return;
    }

    if (flow && !preview) {
      const city = addressCity?.name;
      const country = addressCity?.country;
      if (city && country) {
        const query = new URLSearchParams({ city, country });
        setSaving(true);
        wizard?.setBusy(true);
        try {
          const response = await fetch(`/api/listings?${query}`, { cache: "no-store" });
          if (response.ok && (await response.json()).conflict === true) {
            issue("offer-city", de ? "Du hast bereits ein aktives Angebot in dieser Stadt." : "You already have an active home offer in this city.");
            return;
          }
        } catch {
          // The publish request enforces the same rule if the early check is unavailable.
        } finally {
          setSaving(false);
          wizard?.setBusy(false);
        }
      }
      if (wizard) onAdvance?.();
      else showStep(true);
      return;
    }


    if (!existing && (!personalHome || !authorisedToRent)) {
      setError(confirmations.required);
      e.currentTarget.querySelector<HTMLInputElement>(personalHome ? "#offer-authorised-to-rent" : "#offer-personal-home")?.focus();
      return;
    }
    setSaving(true);
    wizard?.setBusy(true);
    try {
      const endpoint = "/api/listings";
      const path = wizard?.draftPath ?? location.pathname + location.search;
      const previous = readPublishingDraft(wizard?.ownerId);
      const key = previous?.path === path && previous.pending ? previous.pending.key : crypto.randomUUID();
      const publicDetails = {
        ...propertyDetails,
        floor: propertyDetails.floor ? redactPropertyAddress(propertyDetails.floor) : null,
        sharedLiving: roomType === "shared" && propertyDetails.sharedLiving ? redactPropertyAddress(propertyDetails.sharedLiving) : null,
      };
      const publicCosts = redactPropertyAddress(mandatoryCosts.trim());
      const payload = JSON.stringify({
        personalHome,
        authorisedToRent,
        title: redactPropertyAddress(title),
        description: redactPropertyAddress(description) || undefined,
        summary: redactPropertyAddress(summary) || undefined,
        swapDestination: offerSwap ? redactPropertyAddress(swapDestination.trim()) : null,
        publicLocation,
        fixedStayCents: fixedStay ? Math.round(Number(fixedStay) * 100) : null,
        priceNightCents: priceNight ? Math.round(Number(priceNight) * 100) : null,
        priceWeekCents: priceWeek ? Math.round(Number(priceWeek) * 100) : null,
        priceMonthCents: priceMonth ? Math.round(Number(priceMonth) * 100) : null,
        roomType,
        flatmateCount: roomType === "shared" && flatmateCount !== "" ? Number(flatmateCount) : null,
        maxGuests: maxGuests ? Number(maxGuests) : null,
        flintaOnly,
        anmeldung: anmeldung && hasAnmeldung(country),
        petsAllowed,
        propertyDetails: publicDetails,
        utilityStatus,
        mandatoryCosts: publicCosts || null,
        depositCents: Math.round(Number(deposit) * 100),
        minNights: showStayLimits && minNights ? Number(minNights) : null,
        maxNights: showStayLimits && maxNights ? Number(maxNights) : null,
        blocks: availabilityPeriods,
        flexibleDays: existing?.flexibleDays.map(fromDayNumber) ?? [],
        photoKeys,
      });
      const response = await fetch(existing ? `${endpoint}/${existing.id}` : `${endpoint}${de ? "?lang=de" : ""}`, {
        method: existing ? "PUT" : "POST",
        headers: { "Content-Type": "application/json", ...(!existing ? { "Idempotency-Key": key } : {}) },
        body: payload,
      });

      const body = (await response.json()) as PublishingGateResponse;
      if (!response.ok) {
        setNeedsPublishingAccess(body.needsPublishingMembership === true);
        const gate = wizard && publishingGateFailed(response.status, body);
        if (body.needsPublishingMembership || body.needsIdCheck || gate) savePublishingDraft({ personalHome, authorisedToRent, title: redactPropertyAddress(title), description: redactPropertyAddress(description), summary: redactPropertyAddress(summary), offerSwap, swapDestination: redactPropertyAddress(swapDestination), addressCity, neighbourhood, fixedStay, priceNight, priceWeek, priceMonth, roomType, flatmateCount, maxGuests, flintaOnly, anmeldung, country, petsAllowed, propertyDetails: publicDetails, utilityStatus, mandatoryCosts: publicCosts, deposit, minNights, maxNights, showStayLimits, photoKeys, availabilityPeriods }, path, wizard?.ownerId, body.needsPublishingMembership && !existing ? { endpoint, payload, key } : undefined);
        if (gate) wizard.onRequirement();
        setError(body.error ?? "Couldn't save that.");
        setSaving(false);
        return;
      }
      if (body.created === true) trackLaunchEvent("listing_published");
      if (readPublishingDraft(wizard?.ownerId)?.path === (wizard?.draftPath ?? location.pathname + location.search)) clearPublishingDraft();
      if (wizard) {
        if (typeof body.id !== "number") throw new Error("Missing published post ID");
        wizard.onPublished(body.id);
        return;
      }
      router.push(existing ? withMyPostsOrigin(`/listing/${body.id}`, fromMyPosts) : `/explore?tab=people&offer=${body.id}&posted=${body.id}`);
    } catch {
      setError("Couldn’t save your post. Please try again.");
    } finally {
      setSaving(false);
      wizard?.setBusy(false);
    }
  }

  const rates = ([["night", priceNight], ["week", priceWeek], ["month", priceMonth]] as const)
    .filter(([, v]) => v).map(([p, v]) => `${symbol}${v} / ${p}`).join(" · ");

  const rateFields = [
    { unit: "night", label: "Per night", value: priceNight, update: setPriceNight },
    { unit: "week", label: "Per week", value: priceWeek, update: setPriceWeek },
    { unit: "month", label: "Per month", value: priceMonth, update: setPriceMonth },
    { unit: "total", label: "Total for one continuous period", value: fixedStay, update: setFixedStay },
  ] as const;
  const primaryRate = rateFields.find((rate) => rate.value)?.unit ?? rentUnit;

  const clarifications = ([
          !title.trim() && { label: "Give your home a title.", target: "title", step: 0 },
          !validLocation && { label: "Confirm the city.", target: "offer-city", step: 0 },
          !availabilityPeriods.length && { label: "Choose the dates your home is available.", target: "publishing-availability", step: 0 },
          ((!fixedStay && !priceNight && !priceWeek && !priceMonth) || Boolean(fixedStay && (priceNight || priceWeek || priceMonth || availabilityPeriods.length !== 1))) && { label: "Enter the rent and how often it applies.", target: "publishing-rates", step: 0 },
          utilityStatus === null && { label: "Confirm whether utilities are included.", target: "publishing-utilities", step: 0 },
          !mandatoryCosts.trim() && { label: "Say whether other mandatory costs apply.", target: "publishing-mandatory-costs", step: 0 },
        ] satisfies (false | ClarificationItem)[]).filter((item) => item !== false);
  function hint(target: string) {
    const issue = reviewExtraction && clarifications.find(item => item.target === target);
    return issue && <p className="publishing-clarification mt-1 text-xs text-petrol">{issue.label}</p>;
  }

  return (
    <form aria-busy={saving || photosBusy} data-edit-state={existing ? JSON.stringify([title, description, summary, swapDestination, offerSwap, addressCity, neighbourhood, roomType, flatmateCount, maxGuests, fixedStay, priceNight, priceWeek, priceMonth, utilityStatus, mandatoryCosts, deposit, minNights, maxNights, availabilityPeriods, propertyDetails, flintaOnly, anmeldung, petsAllowed, photoKeys]) : undefined} id={wizard?.formId} noValidate={Boolean(wizard)} onSubmit={submit} suppressHydrationWarning>
      {flow && (preview ? (
        <>
          {!wizard && <StepBar step={3} back={() => showStep(false)} />}
          <h1 className="v6-h1">Ready to share?</h1>
          <p className="mt-2 text-[0.9375rem] text-ink-muted">Visitors see the area, dates, rates, short description and first photo. Approved members can also see your name, full description and photo gallery. Share an exact address privately when arranging a stay.</p>
          {photoKeys.length > 0 && (
            <PhotoCarousel className="mt-5" variant="card" coverPosition={coverPosition(propertyDetails.coverFraming)} urls={photoKeys.map((key) => photoUrl(key, 800))} />
          )}
          {wizard && (<div id="publishing-photos">
          <h2 className="v6-h2">Show us your home.</h2>
          <p className="my-2 text-sm text-ink-muted">Give others a feeling for your home. A few photographs of the living area, bedroom, kitchen and bathroom are a great starting point.</p>
          <PhotoUploader keys={photoKeys} framing={propertyDetails.coverFraming}
            onChange={keys => {
              if (keys[0] !== photoKeys[0]) setPropertyDetails(details => ({ ...details, coverFraming: null }));
              setPhotoKeys(keys);
            }}
            onFramingChange={coverFraming => setPropertyDetails(details => ({ ...details, coverFraming }))}
            onBusyChange={setPhotosBusy} />
        </div>)}
          <p className="mt-5 text-[1.25rem] font-medium leading-snug">{title}</p>
          <p className="mt-1 text-sm text-ink-muted">{selectedCity ? [publicLocation?.neighbourhood, selectedCity.name, !publicLocation?.neighbourhood && countryName(selectedCity.country, de ? "de" : "en")].filter(Boolean).join(", ") : cityHint}</p>
          <dl className="mt-4 border-t border-[#E8E1D6]">
            <PreviewRow label={homeTypeCopy.en.label}>
              {homeTypeCopy.en.options[roomType]}{maxGuests && (de ? ` · Für bis zu ${maxGuests} Personen` : ` · Suitable for up to ${maxGuests}`)}
            </PreviewRow>
            <PreviewRow label="Rent">{fixedStay ? `${symbol}${fixedStay} total for the period below` : rates || "None yet"}</PreviewRow>
            {utilityStatus !== null && <PreviewRow label="Utilities">{utilityLabels[utilityStatus]}</PreviewRow>}
            {mandatoryCosts && <PreviewRow label="Mandatory costs">{mandatoryCosts}</PreviewRow>}
            <PreviewRow label="Deposit">{Number(deposit) > 0 ? `${symbol}${deposit}` : "None"}</PreviewRow>
            <PreviewRow label="Availability">
              {availabilityPeriods.map((b) => formatRange(toDayNumber(b.start), toDayNumber(b.end))).join(", ") || "No dates marked"}
            </PreviewRow>
            <PreviewRow label="Length of stay">
              {stayLengthLabel(Number(minNights) || null, Number(maxNights) || null)}
            </PreviewRow>
            <PreviewRow label="Also">
              {[flintaOnly && "FLINTA only", anmeldung && hasAnmeldung(country) && "Anmeldung possible", petsAllowed && "Pets allowed"]
                .filter(Boolean).join(" · ") || "Nothing else"}
            </PreviewRow>
            {describeProperty(propertyDetails).map((fact) => <PreviewRow key={fact} label="Home detail">{fact}</PreviewRow>)}
            {roomType === "shared" && propertyDetails.sharedLiving && <PreviewRow label="Sharing">{propertyDetails.sharedLiving}</PreviewRow>}
            {propertyDetails.amenities.length > 0 && <PreviewRow label="Amenities">
              {propertyDetails.amenities.map((amenity) => amenityLabels[amenity]).join(" · ")}
            </PreviewRow>}
            {offerSwap && <PreviewRow label="Swap destination">{swapDestination.trim()}</PreviewRow>}
          </dl>
          {summary && <p className="mt-5 text-[0.9375rem] font-medium text-ink">{summary}</p>}
          {description && <p className="mt-5 whitespace-pre-wrap text-[0.9375rem] leading-relaxed text-ink-soft">{description}</p>}
          {wizard?.onEditStep && <div className="mt-4 flex flex-wrap gap-2">
            <button type="button" className="btn btn-secondary" onClick={() => wizard.onEditStep?.(0)}>Edit details</button>
          </div>}

          <PreviewNote />
        </>
      ) : !wizard && (
        <>
          <StepBar step={2} back="/post" />
          <h1 className="v6-h1">Tell us about your home.</h1>
          <p className="mt-2 text-[0.9375rem] text-ink-muted">People will message you directly on Telegram.</p>
        </>
      ))}

      <div hidden={preview} className={flow && !wizard ? "mt-8 space-y-5" : "space-y-5"}>
      <div data-publishing-step hidden={Boolean(wizard && wizard.step !== 0)} className="space-y-5">
      {!existing && (aiEnabled || wizard) && <AIPublishingInput<ListingDraft> kind="offer" descriptionLimit={4000}
        enabled={aiEnabled} entryVisible={choosingMethod} post={sourceText} onTextChange={setSourceText}
        onDraft={draft => { applyDraft(draft); showEntry(false); setError(null); }}
        onManual={() => { showEntry(false); setError(null); }}
        onEditText={() => showEntry(true)} onReview={setReviewExtraction} onBusy={wizard?.setBusy}
        onClarify={wizard?.onEditStep ? ({ step, target }) => wizard.onEditStep?.(step, target) : undefined}
        missing={clarifications} />}
      <div hidden={choosingMethod} className="space-y-5">
      <Section title="The place">
        <div>
          <label className="label" htmlFor="title">Title</label>
          <input suppressHydrationWarning id="title" required maxLength={120} className="field" value={title}
                 onChange={(e) => setTitle(e.target.value)}
                 placeholder="Sunny room in Neukölln, quiet courtyard" />
          {hint("title")}
        </div>

        {existing && <div>
          <label className="label" htmlFor="summary">Short description <span className="font-normal text-ink-faint">(optional)</span></label>
          <input suppressHydrationWarning id="summary" maxLength={160} className="field" value={summary}
                 onChange={(e) => setSummary(e.target.value)}
                 placeholder="Bright room with a balcony, two calm flatmates, close to the canal" />
          <p className="mt-1 text-xs text-ink-faint">
            Everyone can see this, including people who aren&apos;t members yet. Leave out your address and names.
            <span className="float-right tabular-nums">{summary.length}/160</span>
          </p>
        </div>}

        <div>
          <label className="label" htmlFor="description">Description</label>
          <textarea suppressHydrationWarning id="description" rows={6} maxLength={4000} className="field resize-y"
                    value={description} onChange={(e) => setDescription(e.target.value)}
                    placeholder="What's it like? Who lives there? Anything worth knowing." />
          <p className="mt-1 text-xs text-ink-faint">
            Write it in your own words. Only approved members see it.
          </p>
        </div>

      </Section>
      <Section title={de ? "Wo ist dein Zuhause?" : "Where is your home?"}>
        <div data-validation-anchor>
          <label className="label" htmlFor="offer-city">{de ? "Stadt" : "City"}</label>
          {hint("offer-city")}
          <PlaceInput key={cityHint} id="offer-city" place={addressCity} initialText={useExistingCity && existing ? `${existing.city}, ${countryName(existing.country, de ? "de" : "en")}` : cityHint}
            required
            placeholder={de ? "Stadt eingeben…" : "Enter a city…"}
            onEdit={() => setUseExistingCity(false)}
            onChange={city => {
              const previousName = addressCity?.name ?? cityHint;
              const previousCountry = addressCity?.country ?? existing?.country ?? start?.country;
              const sameCity = city && city.name.localeCompare(previousName, undefined, { sensitivity: "base" }) === 0
                && (!previousCountry || previousCountry === city.country);
              setAddressCity(city);
              if (!sameCity) setNeighbourhood("");
              setCountry(city?.country ?? existing?.country ?? null);
            }} />
        </div>
        {selectedCity && availableAreas.length > 0 && <OfferNeighbourhood
          key={`${selectedCity.name}|${selectedCity.country}`}
          options={availableAreas} value={availableAreas.includes(neighbourhood) ? neighbourhood : ""} de={de}
          onChange={setNeighbourhood} />}
        {reviewExtraction && !selectedCity && neighbourhood && <p className="text-sm text-ink-muted">
          {de ? `Vorgeschlagener Stadtteil: ${neighbourhood}. Bitte bestätige zuerst die Stadt.`
            : `Suggested neighbourhood: ${neighbourhood}. Confirm the city first.`}
        </p>}
        <p className="text-xs italic text-ink-muted">{de ? "Deine genaue Adresse bleibt privat." : "Your exact address stays private."}</p>
      </Section>
        {!wizard && <Section title={de ? "Fotos" : "Photographs"}><div id="publishing-photos">
          <h2 className="v6-h2">Show us your home.</h2>
          <p className="my-2 text-sm text-ink-muted">Give others a feeling for your home. A few photographs of the living area, bedroom, kitchen and bathroom are a great starting point.</p>
          <PhotoUploader keys={photoKeys} framing={propertyDetails.coverFraming}
            onChange={keys => {
              if (keys[0] !== photoKeys[0]) setPropertyDetails(details => ({ ...details, coverFraming: null }));
              setPhotoKeys(keys);
            }}
            onFramingChange={coverFraming => setPropertyDetails(details => ({ ...details, coverFraming }))}
            onBusyChange={setPhotosBusy} />
        </div></Section>}

      </div>
      </div>
      <div data-publishing-step hidden={Boolean(choosingMethod || (wizard && wizard.step !== 0))} className="space-y-5">
      <Section title="About your home">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="roomType">{homeTypeCopy.en.label}</label>
            <select suppressHydrationWarning id="roomType" className="field" value={roomType}
                    onChange={(e) => setRoomType(e.target.value as "whole_flat" | "shared")}>
              <option value="whole_flat">{homeTypeCopy.en.options.whole_flat}</option>
              <option value="shared">{homeTypeCopy.en.options.shared}</option>
            </select>
        <div className="space-y-2">
        <label className="flex items-start gap-2.5">
          <input suppressHydrationWarning type="checkbox" className="mt-0.5" checked={offerSwap}
                 onChange={(e) => setOfferSwap(e.target.checked)} />
          {de ? "Ich bin offen für einen Wohnungstausch" : "I’m open to a home swap"}
        </label>
        {offerSwap && (
          <div>
            <label className="label" htmlFor="swap-destination">Where would you like to stay?</label>
            <input suppressHydrationWarning id="swap-destination" className="field" placeholder="City or area"
                   required maxLength={120} value={swapDestination} onChange={(e) => setSwapDestination(e.target.value)} />
          </div>
        )}
        </div>
          </div>

          {existing && roomType === "shared" && (
            <div>
              <label className="label" htmlFor="flatmates">People already living there</label>
              <input suppressHydrationWarning id="flatmates" type="number" min={0} max={20} className="field"
                     value={flatmateCount} onChange={(e) => setFlatmateCount(e.target.value)} />
            </div>
          )}

          <div>
            <PeopleCounter label={de ? "Geeignet für bis zu" : "Suitable for up to"}
              value={maxGuests} onChange={setMaxGuests} optional de={de} />
          </div>
        </div>

      </Section>

      <Section title="Availability">
        <div id="publishing-availability">{hint("publishing-availability")}
          <AvailabilityEditor periods={availabilityPeriods} onChange={setAvailabilityPeriods} existing={Boolean(existing)} de={de} />
        </div>
        <fieldset>
          <label className="flex min-h-11 items-center gap-2 text-sm">
            <input type="checkbox" checked={showStayLimits} onChange={event => {
              setShowStayLimits(event.target.checked);
              if (!event.target.checked) { setMinNights(""); setMaxNights(""); }
            }} />
            Set a minimum or maximum stay
          </label>
          {showStayLimits && <>
            <div className="mt-3 grid gap-2 min-[375px]:grid-cols-2 sm:gap-4">
              <div>
                <label className="label" htmlFor="minNights">Minimum stay<span className="sr-only"> in nights</span></label>
                <div className="relative">
                  <input id="minNights" type="text" inputMode="numeric"
                    className="field !pr-12" placeholder="No minimum"
                    value={minNights} onChange={event => setMinNights(event.target.value)} />
                  <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-2 flex items-center text-xs text-ink-muted">nights</span>
                </div>
              </div>
              <div>
                <label className="label" htmlFor="maxNights">Maximum stay<span className="sr-only"> in nights</span></label>
                <div className="relative">
                  <input id="maxNights" type="text" inputMode="numeric"
                    className="field !pr-12" placeholder="No maximum"
                    value={maxNights} onChange={event => setMaxNights(event.target.value)} />
                  <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-2 flex items-center text-xs text-ink-muted">nights</span>
                </div>
              </div>
            </div>
          </>}
        </fieldset>
      </Section>

      <Section title="Rent"
               hint={`Fill in whichever rates you offer, in ${currencyName}: the currency of the selected city. People searching a long stay will see your monthly rate, short stays the nightly one.`}>
        {existing?.pausedReason === "pricing_review" && <RetroError title="Review your price">
          Your available dates changed. Enter a total for the remaining continuous period,
          or choose nightly, weekly or monthly rent if separate periods remain.
        </RetroError>}
        <div id="publishing-rates" className="space-y-2">
          {hint("publishing-rates")}
          <label className="block">
            <span className="label">Rent unit</span>
            <select className="field" value={primaryRate} disabled={rateFields.some((rate) => Boolean(rate.value))}
              onChange={(event) => {
                const rate = rateFields.find((option) => option.unit === event.target.value);
                if (rate) setRentUnit(rate.unit);
              }}>
              {rateFields.map((rate) => <option key={rate.unit} value={rate.unit}>{rate.label}</option>)}
            </select>
          </label>
          {rateFields.filter((rate) => rate.unit === primaryRate || rate.value ||
            (showOtherRates && primaryRate !== "total" && rate.unit !== "total")).map((rate) => (
            <RateField key={rate.unit} label={rate.label} symbol={symbol} value={rate.value} onChange={(value) => {
              if (rate.unit === primaryRate) setRentUnit(rate.unit);
              rate.update(value);
            }} />
          ))}
          {!showOtherRates && primaryRate !== "total" && <button type="button" className="v6-link min-h-11"
            onClick={() => setShowOtherRates(true)}>+ Add another rate</button>}
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <label>
            <span className="label">Are utilities included in the rent?</span>
            {hint("publishing-utilities")}
            <select id="publishing-utilities" className="field" value={utilityStatus ?? ""}
              onChange={(event) => setUtilityStatus(utilityStatuses.find(status => status === event.target.value) ?? null)}>
              <option value="">Choose an answer</option>
              {utilityStatuses.map(status => <option key={status} value={status}>{utilityLabels[status]}</option>)}
            </select>
          </label>
          <label>
            <span className="label">Mandatory costs outside rent</span>
            {hint("publishing-mandatory-costs")}
            <input id="publishing-mandatory-costs" className="field" maxLength={500} value={mandatoryCosts}
              onChange={(event) => setMandatoryCosts(event.target.value)}
              placeholder="Amount and frequency, or None" />
          </label>
        </div>
        <div className="pt-2">
          <label className="label" htmlFor="deposit">Deposit ({symbol}, 0 for none)</label>
          <input suppressHydrationWarning id="deposit" type="number" min={0} step="1" className="field sm:max-w-48"
                 value={deposit} onChange={(e) => setDeposit(e.target.value)} />
        </div>
      </Section>

      <PropertyDetailsFields details={propertyDetails} onChange={setPropertyDetails} legacy={Boolean(existing)} />

      <details>
        <AccordionSummary>Good to know</AccordionSummary>
        <div className="grid gap-3 pt-2 sm:grid-cols-2">
          {hasAnmeldung(country) && <label>
            <span className="label">Anmeldung</span>
            <select className="field" value={String((propertyDetails.registrationPossible === undefined ? anmeldung || null : propertyDetails.registrationPossible) ?? "")} onChange={event => {
              const value = event.target.value === "" ? null : event.target.value === "true";
              setAnmeldung(value === true);
              setPropertyDetails({ ...propertyDetails, registrationPossible: value });
            }}>
              <option value="">Not specified</option>
              <option value="true">Possible</option>
              <option value="false">Not possible</option>
            </select>
          </label>}
          <label>
            <span className="label">Pets</span>
            <select className="field" value={(propertyDetails.petPolicy === undefined && petsAllowed ? "welcome" : propertyDetails.petPolicy) ?? ""} onChange={event => {
              const petPolicy = event.target.value as PropertyDetails["petPolicy"] | "";
              setPetsAllowed(petPolicy === "welcome");
              setPropertyDetails({ ...propertyDetails, petPolicy: petPolicy || null });
            }}>
              <option value="">Not specified</option>
              <option value="welcome">Welcome</option>
              <option value="by_agreement">By agreement</option>
              <option value="not_allowed">Not allowed</option>
            </select>
          </label>
          <label>
            <span className="label">Smoking indoors</span>
            <select className="field" value={propertyDetails.smoking ?? ""} onChange={event => setPropertyDetails({
              ...propertyDetails, smoking: (event.target.value || null) as PropertyDetails["smoking"],
            })}>
              <option value="">Not specified</option>
              <option>Allowed</option>
              <option>Not allowed</option>
              {propertyDetails.smoking === "Ask me" && <option>Ask me</option>}
            </select>
          </label>
        </div>
      </details>

      {(roomType === "shared" || flintaOnly) && <details>
        <AccordionSummary>Living together</AccordionSummary>
        <div className="space-y-3 pt-2">
          {(roomType === "shared" || existing?.flintaOnly) && <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={flintaOnly} onChange={event => setFlintaOnly(event.target.checked)} />
            FLINTA-only household requirement
          </label>}
          {roomType === "shared" && <label className="block">
            <span className="label">Anything else worth knowing?</span>
            <textarea className="field" rows={2} maxLength={500}
              placeholder="We’re a vegetarian household, enjoy cooking together and appreciate quiet evenings…"
              value={propertyDetails.sharedLiving ?? ""}
              onChange={event => setPropertyDetails({ ...propertyDetails, sharedLiving: event.target.value || null })} />
          </label>}
        </div>
      </details>}



      </div>

      </div>

      {!existing && (preview || !flow) && !choosingMethod && (
        <fieldset className="mt-4 space-y-3">
          <legend className="text-sm text-ink-muted">{confirmations.explanation}</legend>
          <label className="flex items-start gap-2 text-sm">
            <input id="offer-personal-home" type="checkbox" className="mt-0.5" checked={personalHome}
              onChange={event => setPersonalHome(event.target.checked)} />
            {confirmations.personal}
          </label>
          <label className="flex items-start gap-2 text-sm">
            <input id="offer-authorised-to-rent" type="checkbox" className="mt-0.5" checked={authorisedToRent}
              onChange={event => setAuthorisedToRent(event.target.checked)} />
            {confirmations.permission}
          </label>
        </fieldset>
      )}
      {error && (
        <RetroError className="mt-6" title={error === TOO_MANY_LISTINGS ? "You already have two active home offers." : needsPublishingAccess ? "Publishing access needed" : undefined}>
          <p>{error}</p>
          {error === TOO_MANY_LISTINGS && <MyPostsLink className="v6-link mt-2 inline-flex min-h-11 items-center">Manage my posts</MyPostsLink>}
          {needsPublishingAccess && (
            <>
              {wizard ? (
                <Link href="/membership" className="v6-link mt-2 inline-flex min-h-11 items-center">{de ? "Jahresmitgliedschaft ansehen und zum Entwurf zurückkehren" : "View annual membership and return to your draft"}</Link>
              ) : (
                <>
                  <p className="mt-2">Keep this form open to keep your entries.</p>
                  <a href="/membership" target="_blank" rel="noopener" className="v6-link mt-2 inline-flex min-h-11 items-center">
                    {de ? "Jahresmitgliedschaft ansehen (öffnet einen neuen Tab)" : "View annual membership (opens in a new tab)"}
                  </a>
                </>
              )}
            </>
          )}
        </RetroError>
      )}

      {/* Cancel goes somewhere fixed: "back" depended on browser history and
          sometimes went nowhere, or to a stale page. */}
      <div hidden={Boolean(wizard)} className={wizard ? "" : "btn-row mt-8"}>
        {preview ? (
          <button type="button" onClick={() => showStep(false)} className="btn btn-secondary">Edit details</button>
        ) : (
          <Link data-edit-cancel={existing ? "" : undefined} href={existing ? withMyPostsOrigin("/my-listings", fromMyPosts) : "/"} className="btn btn-secondary">Cancel</Link>
        )}
        <button type="submit" disabled={saving || photosBusy} className="btn btn-primary">
          {saving ? "Publishing…" : existing ? "Save changes" : preview ? "Publish" : "Preview post"}
        </button>
      </div>
    </form>
  );
}

/** One optional rate. Blank means the host doesn't offer that period. */
function RateField({ label, symbol, value, onChange }:
  { label: string; symbol: string; value: string; onChange: (v: string) => void }) {
  return (
    <div className="flex items-center gap-3">
      <span className="w-24 shrink-0 text-sm text-ink-soft">{label}</span>
      <div className="relative flex-1 sm:max-w-40">
        <input suppressHydrationWarning aria-label={label} type="number" min={0} step="0.01" className="field pr-12" value={value}
               placeholder="Optional" onChange={(e) => onChange(e.target.value)} />
        <span className="absolute right-3 top-1/2 -translate-y-1/2 text-sm text-ink-faint">{symbol}</span>
      </div>
    </div>
  );
}
