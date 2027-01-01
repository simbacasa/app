"use client";

import { amenityFactIcons, ListingInfoIcon } from "@/components/listing-info-icon";
import { draftHref } from "@/lib/account-draft-types";

import { returnFromPostEditor } from "./post-edit-link";

import { formatOpenEnded } from "@/lib/open-ended-availability";
import { advertisedPrice, recurringCostsUnknown } from "@/lib/accommodation-cost";
import { addressRegistrationCopy, addressRegistrationLabel, addressRegistrationStatus, type RegistrationStatus } from "@/lib/address-registration";
import { RetroDropdown } from "@/components/retro-dropdown";

import { trackLaunchEvent } from "@/lib/launch-analytics";

import { AccordionSummary } from "@/components/v6/accordion-summary";

import { MyPostsLink } from "@/components/my-posts-back";
import { withMyPostsOrigin } from "@/lib/my-posts-navigation";

import { homeTypeCopy } from "@/lib/home-type-copy";

import { MANDATORY_COST_AMOUNT_REQUIRED, mandatoryCostDetails, NO_MANDATORY_COSTS, readUtilityStatus, utilityLabels, utilityStatuses, type UtilityStatus } from "@/lib/utilities";

import { scrollPageToTop } from "@/lib/app-scroll";
import { HOME_CAPACITY_REQUIRED, NEIGHBOURHOOD_REQUIRED, TOO_MANY_LISTINGS } from "@/lib/listing-rules";
import { OFFER_TITLE_LIMIT, OFFER_TITLE_TOO_LONG, offerTitleExceedsLimit, offerTitleLength } from "@/lib/offer-title";
import { publishingGateFailed, publishingStep, reportPublishingIssue, type PublishingGateResponse, type PublishingSteps } from "@/lib/publishing-steps";

import type { PostPrefill } from "@/lib/post-prefill";
import { RetroError } from "@/components/v6/retro-error";
import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { homeOfferConfirmationsCopy } from "@/lib/home-offer-confirmations";
import { clearPublishingDraft, readPublishingDraft, savePublishingDraft } from "@/lib/membership-draft";
import { useRouter, useSearchParams } from "next/navigation";
import { ChoiceButtons } from "./choice-buttons";
import { PropertyDetailsFields } from "./property-details-fields";
import { amenityLabels, careLabels, coverPosition, emptyPropertyDetails, type PropertyDetails } from "@/lib/property-details";
import { AvailabilityEditor } from "./availability-editor";
import { OfferNeighbourhood, otherNeighbourhood } from "./publishing-neighbourhoods";
import { daysToBlocks, periodsOverlap, type DatedPeriod } from "@/lib/availability";
import { PhotoCarousel } from "./photo-carousel";
import { PhotoUploader } from "./photo-uploader";
import { PlaceInput } from "./place-input";
import { StreetInput } from "./street-input";
import { SwapQuestion } from "./swap-question";
import { SwapPlaces } from "./swap-places";
import { readStreetArea, type StreetArea } from "@/lib/street-suggestions";
import type { PlaceSuggestion } from "@/lib/geo";
import { areasFor, hasAnmeldung } from "@/lib/areas";
import { currencyFor, currencySymbol, namesOtherCurrency } from "@/lib/currency";
import { fromDayNumber, toDayNumber, todayInBerlin } from "@/lib/dates";
import { usePublishingExtraction } from "./use-publishing-extraction";
import { CONFIRM_DRAFT_DATES, ConfirmDraftDates } from "./confirm-draft-dates";
import { AIPublishingInput, type ClarificationItem } from "./ai-publishing-input";
import { countryName } from "@/lib/explore-locations";
import type { ListingDraft } from "@/lib/listing-draft";
import type { FullListing } from "@/lib/listings";
import { stayLengthLabel } from "@/lib/listing-rules";
import { OFFER_PHOTO_REQUIRED, photoUrl } from "@/lib/photos";
import { PeopleCounter } from "./people-counter";
import { EditPostActions } from "./edit-post-actions";
import { PublishingSection as Section } from "./publishing-section";
import { formatMoney, formatRate, quotedRates } from "@/lib/pricing";
import { rentalDateRange } from "@/lib/dates";
import { homeSharingGuideHref } from "@/lib/home-sharing-guide";
import { PostLimitHelp } from "./post-limit-notice";
import { PublicSharingOption } from "./public-sharing-option";
import { PublishingReview, ReviewPrivacy, ReviewSticker, type ReviewMember } from "./publishing-review";
import { StepBar } from "./v6/post-steps";

export function ListingForm({ existing, fromMyPosts, returnHref, aiEnabled = false, prefill, wizard, onAdvance, locationReview, reviewMember }: {
  existing?: Omit<FullListing, "address" | "lat" | "lng" | "correctionBaseline"> & {
    /** Roughly where the home is, to look for streets around it. */
    near: StreetArea;
    streetArea: StreetArea | null;
  }; aiEnabled?: boolean;
  /** Share a home's quick start, for a new post. */
  prefill?: PostPrefill;
  wizard?: PublishingSteps;
  reviewMember?: ReviewMember;
  onAdvance?: () => void;
  fromMyPosts?: string | null;
  returnHref?: string;
  locationReview?: { place?: PlaceSuggestion; draft?: ListingDraft; neighbourhood?: string };
}) {
  const start = existing ? undefined : prefill;
  const startPrice = (period: "night" | "week" | "month") =>
    start?.price?.period === period ? String(start.price.amount) : "";
  const [allowPublicSharing, setAllowPublicSharing] = useState(existing?.allowPublicSharing ?? false);
  const router = useRouter();
  const ownFormId = useId();
  const formId = wizard?.formId ?? ownFormId;
  const de = useSearchParams().get("lang") === "de";

  const locale = de ? "de" : "en";
  const confirmations = homeOfferConfirmationsCopy[locale];
  const registrationCopy = addressRegistrationCopy[locale];
  const [personalHome, setPersonalHome] = useState(false);
  const [authorisedToRent, setAuthorisedToRent] = useState(false);
  const [title, setTitle] = useState(existing?.title ?? "");
  const titleTooLong = offerTitleExceedsLimit(title, existing?.title);
  const [description, setDescription] = useState(existing?.description ?? "");
  const [summary, setSummary] = useState(existing?.summary ?? "");
  const [offerSwap, setOfferSwap] = useState(Boolean(existing?.swapDestination));
  const [swapDestination, setSwapDestination] = useState(existing?.swapDestination ?? "");
  const [onlySwap, setOnlySwap] = useState(existing?.swapOnly ?? false);
  const swapOnly = offerSwap && onlySwap;
  const [addressCity, setAddressCity] = useState<PlaceSuggestion | null>(locationReview?.place ?? null);
  const [neighbourhood, setNeighbourhood] = useState(existing?.neighbourhood ?? locationReview?.neighbourhood ?? "");
  const [useExistingCity, setUseExistingCity] = useState(Boolean(existing));
  const selectedCity = addressCity ?? (useExistingCity && existing
    ? { name: existing.city, country: existing.country, providerId: undefined, ...existing.near } : null);
  const availableAreas = selectedCity ? areasFor(selectedCity.name, selectedCity.country) : [];
  /** The circle around the host's street. The street itself never leaves its field. */
  const [streetArea, setStreetArea] = useState<StreetArea | null>(existing?.streetArea ?? null);
  /** Homes from before keep what they have until their city changes. */
  const areaMissing = availableAreas.length > 0 && !useExistingCity && !availableAreas.includes(neighbourhood) && neighbourhood !== otherNeighbourhood;
  const publicLocation = selectedCity ? {
    city: selectedCity.name, country: selectedCity.country, providerId: selectedCity.providerId,
    neighbourhood: availableAreas.includes(neighbourhood) ? neighbourhood : null,
    streetArea,
  } : undefined;

  const [unselectedCity, setUnselectedCity] = useState("");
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
  const currency = existing?.currency ?? currencyFor(country);
  const [currencyReview, setCurrencyReview] = useState(false);
  const symbol = currencySymbol(currency);
  const [petsAllowed, setPetsAllowed] = useState(existing?.petsAllowed ?? false);
  const [propertyDetails, setPropertyDetails] = useState(existing?.propertyDetails ?? emptyPropertyDetails);
  const [utilityStatus, setUtilityStatus] = useState<UtilityStatus | null>(readUtilityStatus(existing?.utilityStatus, existing?.utilitiesIncluded));
  const [mandatoryCosts, setMandatoryCosts] = useState(mandatoryCostDetails(existing?.mandatoryCosts));
  const [hasAdditionalMandatoryCosts, setHasAdditionalMandatoryCosts] = useState(Boolean(mandatoryCosts));
  const [oneTimeCost, setOneTimeCost] = useState(existing?.oneTimeMandatoryCostCents ? String(existing.oneTimeMandatoryCostCents / 100) : "");
  const [recurringCost, setRecurringCost] = useState(existing?.recurringMandatoryCost ? String(existing.recurringMandatoryCost.cents / 100) : "");
  const [recurringCostPeriod, setRecurringCostPeriod] = useState<"night" | "week" | "month">(existing?.recurringMandatoryCost?.period ?? "month");
  const [deposit, setDeposit] = useState(existing ? String(existing.depositCents / 100) : "0");
  const [showStayLimits, setShowStayLimits] = useState(Boolean(existing?.minNights || existing?.maxNights));
  const [minNights, setMinNights] = useState(existing?.minNights ? String(existing.minNights) : "");
  const [maxNights, setMaxNights] = useState(existing?.maxNights ? String(existing.maxNights) : "");
  const [photosBusy, setPhotosBusy] = useState(false);
  const [draftStatus, setDraftStatus] = useState("");
  const [photoKeys, setPhotoKeys] = useState<string[]>(existing?.photoKeys ?? []);

  const [openEnded, setOpenEnded] = useState(existing ? existing.openEndedStartDay != null : start?.openStart !== undefined);
  const [openStart, setOpenStart] = useState(existing?.openEndedStartDay != null ? fromDayNumber(existing.openEndedStartDay) : start?.openStart !== undefined ? fromDayNumber(start.openStart) : "");
  const [availabilityPeriods, setAvailabilityPeriods] = useState<DatedPeriod[]>(
    existing ? existing.blocks.map(({ startDay, endDay }) => ({ start: fromDayNumber(startDay), end: fromDayNumber(endDay) }))
      : start?.from != null && start.until != null ? [{ start: fromDayNumber(start.from), end: fromDayNumber(start.until) }] : [],
  );

  // A swap can leave the dates to the two sides. It is then open from the day it is posted.
  const datesAgreed = swapOnly && openEnded;
  const openFrom = datesAgreed ? fromDayNumber(existing?.swapOnly && existing.openEndedStartDay != null ? existing.openEndedStartDay : todayInBerlin()) : openStart;
  function chooseOnlySwap(next: boolean) {
    setOnlySwap(next);
    if (next && !availabilityPeriods.length && !openStart) setOpenEnded(true);
  }

  // The dates the member still has to confirm. Changing them counts as confirming.
  const [datesToConfirm, setDatesToConfirm] = useState<string | null>(null);
  const confirmDates = !datesAgreed && datesToConfirm !== null && datesToConfirm === JSON.stringify(openEnded ? openStart : availabilityPeriods);

  const apply = usePublishingExtraction({
    title, description, location: [cityHint, neighbourhood, addressCity], rates: [fixedStay, priceNight, priceWeek, priceMonth],
    propertyDetails, utilityStatus, additionalCosts: { hasAdditionalMandatoryCosts, mandatoryCosts, oneTimeCost, recurringCost, recurringCostPeriod }, deposit, roomType, maxGuests, flintaOnly, anmeldung, petsAllowed,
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
          setStreetArea(null);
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
      setRentUnit(null);
    });
    apply("propertyDetails", {
      ...propertyDetails,
      sizeSqm: d.propertyDetails.sizeSqm ?? propertyDetails.sizeSqm,
      bedrooms: d.propertyDetails.bedrooms ?? propertyDetails.bedrooms,
      furnishing: d.propertyDetails.furnishing ?? propertyDetails.furnishing,
      smoking: d.propertyDetails.smoking ?? propertyDetails.smoking,
      petPolicy: d.propertyDetails.petPolicy ?? propertyDetails.petPolicy,
      registrationPossible: d.propertyDetails.registrationByArrangement ? null : d.anmeldung ?? propertyDetails.registrationPossible,
      registrationByArrangement: d.propertyDetails.registrationByArrangement ?? (d.anmeldung === null ? propertyDetails.registrationByArrangement : undefined),
      floor: d.propertyDetails.floor ?? propertyDetails.floor,
      sharedLiving: d.propertyDetails.sharedLiving ?? propertyDetails.sharedLiving,
      amenities: [...new Set([...propertyDetails.amenities, ...d.propertyDetails.amenities])],
      featureFlags: undefined,
    }, setPropertyDetails);
    const extractedUtilities = readUtilityStatus(d.utilityStatus, d.utilitiesIncluded);
    if (extractedUtilities) apply("utilityStatus", extractedUtilities, setUtilityStatus);
    if (d.mandatoryCosts) {
      const details = mandatoryCostDetails(d.mandatoryCosts).slice(0, 500);
      apply("additionalCosts", {
        hasAdditionalMandatoryCosts: Boolean(details), mandatoryCosts: details,
        oneTimeCost: details ? eur(d.oneTimeCostEuros ?? null) : "",
        recurringCost: details ? eur(d.recurringCost?.amount ?? null) : "",
        recurringCostPeriod: d.recurringCost?.period ?? recurringCostPeriod,
      }, costs => {
        setHasAdditionalMandatoryCosts(costs.hasAdditionalMandatoryCosts);
        setMandatoryCosts(costs.mandatoryCosts);
        setOneTimeCost(costs.oneTimeCost);
        setRecurringCost(costs.recurringCost);
        setRecurringCostPeriod(costs.recurringCostPeriod);
      });
    }
    if (d.depositEuros !== null) apply("deposit", eur(d.depositEuros), setDeposit);
    if (d.roomType) apply("roomType", d.roomType, setRoomType);
    if (d.maxGuests !== null) apply("maxGuests", String(d.maxGuests), setMaxGuests);
    if (d.flintaOnly !== null) apply("flintaOnly", d.flintaOnly, setFlintaOnly);
    if (d.anmeldung !== null || d.propertyDetails.registrationByArrangement) apply("anmeldung", d.anmeldung === true, setAnmeldung);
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
    if (d.openEnded) {
      setOpenEnded(true);
      setOpenStart(d.openEnded.start ?? "");
      setFixedStay("");
      if (rentUnit === "total") setRentUnit(null);
    }
    if (d.periods.length) apply("availabilityPeriods", d.periods, setAvailabilityPeriods);
    setDatesToConfirm(d.datesToConfirm ? JSON.stringify(d.openEnded ? d.openEnded.start : d.periods) : null);
  }

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const errorBox = useRef<HTMLDivElement>(null);
  /** The message sits below a long review, so bring it into view. */
  function showError(message: string) {
    flushSync(() => setError(message));
    errorBox.current?.scrollIntoView({ block: "nearest" });
  }
  const [needsPublishingAccess, setNeedsPublishingAccess] = useState(false);
  // New posts: details (stage 2), then a preview (stage 3) before publishing.
  // The fields stay mounted while previewing, so Back keeps everything.
  const flow = !existing;
  const [pagePreview, setPreview] = useState(false);
  /** The unit the member picked for the main rent. Until then it follows the rent already filled in. */
  const [rentUnit, setRentUnit] = useState<"night" | "week" | "month" | "total" | null>(null);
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

  const [draftRestored, setDraftRestored] = useState(false);
  const [changesRestored, setChangesRestored] = useState(false);
  useEffect(() => {
    setDraftRestored(true);
    const draft = readPublishingDraft(wizard?.ownerId);
    const values = wizard?.draftSnapshot ?? (draft?.path === (wizard?.draftPath ?? location.pathname + location.search) ? draft?.values : undefined);
    if (!values) return;
    setChangesRestored(!wizard && Boolean(existing));
    showEntry(values.entryVisible === true);
    if (typeof values.reviewExtraction === "boolean") setReviewExtraction(values.reviewExtraction);
    if (typeof values.unselectedCity === "string") setUnselectedCity(values.unselectedCity);
    if (typeof values.allowPublicSharing === "boolean") setAllowPublicSharing(values.allowPublicSharing);
    setPersonalHome(values.personalHome === true);
    setAuthorisedToRent(values.authorisedToRent === true);
    if (typeof values.sourceText === "string") setSourceText(values.sourceText);
    if ("title" in values) setTitle(values.title as string);
    if ("description" in values) setDescription(values.description as string);
    if ("summary" in values) setSummary(values.summary as string);
    if ("offerSwap" in values) setOfferSwap(values.offerSwap as typeof offerSwap);
    if (typeof values.onlySwap === "boolean") setOnlySwap(values.onlySwap);
    if ("swapDestination" in values) setSwapDestination(values.swapDestination as typeof swapDestination);
    if ("addressCity" in values) setAddressCity(values.addressCity as typeof addressCity);
    if ("neighbourhood" in values) setNeighbourhood(values.neighbourhood as typeof neighbourhood);
    if ("streetArea" in values) setStreetArea(readStreetArea(values.streetArea));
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
    if ("mandatoryCosts" in values) {
      const details = mandatoryCostDetails(values.mandatoryCosts as string | null);
      setMandatoryCosts(details);
      setHasAdditionalMandatoryCosts(typeof values.hasAdditionalMandatoryCosts === "boolean" ? values.hasAdditionalMandatoryCosts : Boolean(details));
    }
    if (typeof values.oneTimeCost === "string") setOneTimeCost(values.oneTimeCost);
    if (typeof values.recurringCost === "string") setRecurringCost(values.recurringCost);
    if (values.recurringCostPeriod === "night" || values.recurringCostPeriod === "week" || values.recurringCostPeriod === "month") {
      setRecurringCostPeriod(values.recurringCostPeriod);
    }
    if ("deposit" in values) setDeposit(values.deposit as typeof deposit);
    if ("minNights" in values) setMinNights(values.minNights as typeof minNights);
    if ("maxNights" in values) setMaxNights(values.maxNights as typeof maxNights);
    if ("showStayLimits" in values || "minNights" in values || "maxNights" in values) {
      const restored = typeof values.showStayLimits === "boolean" ? values.showStayLimits : Boolean(values.minNights || values.maxNights);
      setShowStayLimits(restored);
    }
    if (values.rentUnit === "night" || values.rentUnit === "week" || values.rentUnit === "month" || values.rentUnit === "total") {
      const rents = { night: values.priceNight, week: values.priceWeek, month: values.priceMonth, total: values.fixedStay };
      if (rents[values.rentUnit] || !Object.values(rents).some(Boolean)) setRentUnit(values.rentUnit);
    }
    if (typeof values.cityHint === "string") setCityHint(values.cityHint);
    if ("photoKeys" in values) setPhotoKeys(values.photoKeys as typeof photoKeys);
    if (typeof values.openEnded === "boolean") setOpenEnded(values.openEnded);
    if (typeof values.datesToConfirm === "string") setDatesToConfirm(values.datesToConfirm);
    if (typeof values.openStart === "string") setOpenStart(values.openStart);
    if (Array.isArray(values.availabilityPeriods)) setAvailabilityPeriods(values.availabilityPeriods as DatedPeriod[]);
    else if (Array.isArray(values.availableDays)) setAvailabilityPeriods(daysToBlocks(values.availableDays as number[]));
  }, []);

  function draftValues() {
    return {
      allowPublicSharing, personalHome, authorisedToRent, title, description, summary, sourceText,
      offerSwap, onlySwap, swapDestination, addressCity, cityHint, neighbourhood, streetArea, fixedStay, priceNight, priceWeek,
      priceMonth, roomType, flatmateCount, maxGuests, flintaOnly, anmeldung, country, petsAllowed,
      propertyDetails, utilityStatus, hasAdditionalMandatoryCosts, mandatoryCosts, oneTimeCost,
      recurringCost, recurringCostPeriod, deposit, minNights, maxNights, showStayLimits, photoKeys,
      availabilityPeriods, openEnded, openStart, datesToConfirm, rentUnit, unselectedCity, entryVisible: wizard?.entryVisible, reviewExtraction,
    };
  }

  function saveDraft() {
    const saved = savePublishingDraft(draftValues(), wizard?.draftPath, wizard?.ownerId);
    setDraftStatus(saved ? "Draft saved in this tab." : "Couldn’t save your draft. Keep this window open to continue editing.");
  }

  const serializedDraft = wizard?.onSnapshot && draftRestored ? JSON.stringify(draftValues()) : undefined;
  const onSnapshot = wizard?.onSnapshot;
  useEffect(() => {
    if (serializedDraft !== undefined) onSnapshot?.(serializedDraft);
  }, [onSnapshot, serializedDraft]);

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
    if (titleTooLong) { issue("title", OFFER_TITLE_TOO_LONG); return; }
    if (wizard && !preview && !publishingStep(e)) return;

    if (!validLocation) {
      issue("offer-city", "Choose a city from the suggestions.");
      return;
    }
    if (areaMissing) { issue("offer-neighbourhood", NEIGHBOURHOOD_REQUIRED); return; }

    if (photosBusy) { issue("publishing-photos", "Wait for your photos to finish uploading."); return; }
    if (!photoKeys.length) { issue("publishing-photo-requirement", OFFER_PHOTO_REQUIRED); return; }

    if (!maxGuests) {
      issue("publishing-capacity", HOME_CAPACITY_REQUIRED);
      return;
    }
    if (openEnded && !openFrom) {
      issue("open-start", "Choose when the home becomes available.");
      return;
    }
    if (!openEnded && (!availabilityPeriods.length || availabilityPeriods.some(({ start, end }) => !start || !end || end <= start) || periodsOverlap(availabilityPeriods))) {
      issue("publishing-availability", "Enter complete availability periods that don’t overlap.");
      return;
    }
    if (confirmDates) { issue("publishing-confirm-dates", CONFIRM_DRAFT_DATES); return; }
    if (!swapOnly) {
      if (utilityStatus === null && (!existing || hasAdditionalMandatoryCosts)) {
        issue("publishing-utilities", "Confirm whether utilities are included.");
        return;
      }
      if (hasAdditionalMandatoryCosts && !mandatoryCostDetails(mandatoryCosts)) {
        issue("publishing-mandatory-costs", "Say what the additional mandatory costs are for.");
        return;
      }
      if (hasAdditionalMandatoryCosts && !rateCents(recurringCost) && !rateCents(oneTimeCost)) {
        issue("publishing-recurring-cost", MANDATORY_COST_AMOUNT_REQUIRED);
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
    }

    if (showStayLimits && !datesAgreed) {
      const validNights = (value: string) => !value || (/^\d+$/.test(value) && Number(value) >= 1 && Number.isSafeInteger(Number(value)) && Number(value) <= 2147483647);
      if (!validNights(minNights) || (!openEnded && !validNights(maxNights))) {
        issue(!validNights(minNights) ? "minNights" : "maxNights", "Enter a positive whole number of nights.");
        return;
      }
      if (!openEnded && minNights && maxNights && Number(minNights) > Number(maxNights)) {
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
      e.currentTarget.querySelector<HTMLInputElement>("#home-offer-declaration")?.focus({ preventScroll: true });
      showError(confirmations.required);
      return;
    }
    setSaving(true);
    wizard?.setBusy(true);
    try {
      const endpoint = "/api/listings";
      const originalPath = wizard?.draftPath ?? location.pathname + location.search;
      const previous = readPublishingDraft(wizard?.ownerId);
      const accountDraft = wizard?.saveForPublish ? await wizard.saveForPublish(JSON.stringify(draftValues())) : undefined;
      const key = accountDraft?.id ?? (previous?.path === originalPath && previous.pending ? previous.pending.key : crypto.randomUUID());
      const publicDetails = {
        ...propertyDetails,
        floor: propertyDetails.floor || null,
        sharedLiving: roomType === "shared" && propertyDetails.sharedLiving ? propertyDetails.sharedLiving : null,
      };
      const publicCosts = hasAdditionalMandatoryCosts ? mandatoryCostDetails(mandatoryCosts) : null;
      const path = accountDraft ? draftHref("offer", accountDraft.id) : originalPath;
      const payload = JSON.stringify({
        ...(accountDraft && { accountDraft }),
        allowPublicSharing,
        personalHome,
        authorisedToRent,
        currency,
        title,
        description: description || undefined,
        summary: summary || undefined,
        swapDestination: offerSwap ? swapDestination.trim() : null,
        swapOnly,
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
        hasAdditionalMandatoryCosts: hasAdditionalMandatoryCosts && !swapOnly,
        mandatoryCosts: publicCosts,
        oneTimeMandatoryCostCents: hasAdditionalMandatoryCosts && oneTimeCost.trim() ? Math.round(Number(oneTimeCost) * 100) : null,
        recurringMandatoryCost: hasAdditionalMandatoryCosts && recurringCost.trim()
          ? { cents: Math.round(Number(recurringCost) * 100), period: recurringCostPeriod } : null,
        depositCents: Math.round(Number(deposit) * 100),
        minNights: showStayLimits && !datesAgreed && minNights ? Number(minNights) : null,
        maxNights: !openEnded && showStayLimits && maxNights ? Number(maxNights) : null,
        blocks: openEnded ? [] : availabilityPeriods,
        openEndedStart: openEnded ? openFrom : null,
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
        if (body.needsPublishingMembership || body.needsIdCheck || gate) savePublishingDraft(draftValues(), path, wizard?.ownerId, body.needsPublishingMembership && !existing ? { endpoint, payload, key } : undefined);
        if (gate) wizard.onRequirement(body.needsTelegramUsername);
        showError(body.error ?? "Couldn't save that.");
        setSaving(false);
        return;
      }
      if (body.created === true) trackLaunchEvent("listing_published");
      const recoveryPath = readPublishingDraft(wizard?.ownerId)?.path;
      if (recoveryPath === path || recoveryPath === originalPath) clearPublishingDraft();
      if (wizard) {
        if (typeof body.id !== "number") throw new Error("Missing published post ID");
        wizard.onPublished(body.id, allowPublicSharing);
        return;
      }
      if (returnHref) returnFromPostEditor(router, returnHref, true);
      else router.push(existing ? withMyPostsOrigin(`/listing/${body.id}`, fromMyPosts) : `/explore?tab=people&offer=${body.id}&posted=${body.id}`);
    } catch {
      showError("Couldn’t save your post. Please try again.");
    } finally {
      setSaving(false);
      wizard?.setBusy(false);
    }
  }

  const rateCents = (value: string) => value.trim() && Number.isFinite(Number(value)) && Number(value) >= 0
    ? Math.round(Number(value) * 100) : null;
  const fixedAmount = rateCents(fixedStay);
  let fixedPreview;
  const fixedPeriod = availabilityPeriods.length === 1 ? availabilityPeriods[0] : null;
  if (fixedAmount !== null && fixedPeriod?.start && fixedPeriod.end) {
    try {
      fixedPreview = { cents: fixedAmount, startDay: toDayNumber(fixedPeriod.start), endDay: toDayNumber(fixedPeriod.end) };
    } catch { /* Wait for valid dates before showing a fixed-stay total. */ }
  }
  const recurringAmount = hasAdditionalMandatoryCosts ? rateCents(recurringCost) : null;
  const previewAmounts = swapOnly ? {
    swapOnly, openEndedStartDay: datesAgreed ? toDayNumber(openFrom) : null, priceNightCents: null, priceWeekCents: null, priceMonthCents: null,
    utilityStatus: null, mandatoryCosts: null, oneTimeMandatoryCostCents: null, recurringMandatoryCost: null,
  } : {
    priceNightCents: rateCents(priceNight), priceWeekCents: rateCents(priceWeek), priceMonthCents: rateCents(priceMonth),
    fixedStayPrice: fixedPreview, utilityStatus,
    mandatoryCosts: hasAdditionalMandatoryCosts ? mandatoryCosts : utilityStatus ? NO_MANDATORY_COSTS : null,
    oneTimeMandatoryCostCents: hasAdditionalMandatoryCosts ? rateCents(oneTimeCost) : null,
    recurringMandatoryCost: recurringAmount ? { cents: recurringAmount, period: recurringCostPeriod } : null,
  };
  const previewPrice = advertisedPrice(previewAmounts, currency, de ? "de" : "en", true);
  // Publishing saves the draft first, so a new post refused for the limit is always kept.
  const overLimit = error === TOO_MANY_LISTINGS && wizard;
  const publicSharingOption = <PublicSharingOption checked={allowPublicSharing} onChange={setAllowPublicSharing} />;
  const previewLabel = recurringCostsUnknown(previewAmounts) ? "Advertised rent" : "Advertised price";

  const rateFields = [
    { unit: "night", label: "Per night", value: priceNight, update: setPriceNight },
    { unit: "week", label: "Per week", value: priceWeek, update: setPriceWeek },
    { unit: "month", label: "Per month", value: priceMonth, update: setPriceMonth },
    { unit: "total", label: "Total stay", value: fixedStay, update: setFixedStay },
  ] as const;
  const availableRateFields = openEnded ? rateFields.filter(rate => rate.unit !== "total") : rateFields;
  const primaryRate = (openEnded && rentUnit === "total" ? null : rentUnit) ?? availableRateFields.find(rate => rate.value)?.unit ?? "month";
  const mainRate = rateFields.find(rate => rate.unit === primaryRate) ?? rateFields[2];
  // A total stands alone, so nightly, weekly and monthly rents are the only ones to combine.
  const otherRates = availableRateFields.filter(rate => rate.unit !== primaryRate && (rate.value || (showOtherRates && primaryRate !== "total" && rate.unit !== "total")));
  const hasOtherRent = otherRates.some(rate => rate.value);

  const clarifications = ([
          !title.trim() && { label: "Give your home a title.", target: "title", step: 0 },
          !validLocation && { label: "Confirm the city.", target: "offer-city", step: 0 },
          areaMissing && { label: NEIGHBOURHOOD_REQUIRED, target: "offer-neighbourhood", step: 0 },
          !maxGuests && { label: HOME_CAPACITY_REQUIRED, target: "publishing-capacity", step: 0 },
          (openEnded ? !openFrom : !availabilityPeriods.length) && { label: "Choose the dates your home is available.", target: "publishing-availability", step: 0 },
          confirmDates && { label: CONFIRM_DRAFT_DATES, target: "publishing-confirm-dates", step: 0 },
          !swapOnly && ((!fixedStay && !priceNight && !priceWeek && !priceMonth) || Boolean(fixedStay && (priceNight || priceWeek || priceMonth || availabilityPeriods.length !== 1))) && { label: "Enter the rent and how often it applies.", target: "publishing-rates", step: 0 },
          !swapOnly && utilityStatus === null && { label: "Confirm whether utilities are included.", target: "publishing-utilities", step: 0 },
          !swapOnly && hasAdditionalMandatoryCosts && !mandatoryCostDetails(mandatoryCosts) && { label: "Say what the additional mandatory costs are for.", target: "publishing-mandatory-costs", step: 0 },
          !swapOnly && hasAdditionalMandatoryCosts && !rateCents(recurringCost) && !rateCents(oneTimeCost) && { label: MANDATORY_COST_AMOUNT_REQUIRED, target: "publishing-recurring-cost", step: 0 },
        ] satisfies (false | ClarificationItem)[]).filter((item) => item !== false);
  function hint(target: string) {
    const issue = reviewExtraction && clarifications.find(item => item.target === target);
    return issue && <p className="publishing-clarification mt-1 text-xs text-petrol">{issue.label}</p>;
  }

  const registration = addressRegistrationStatus(anmeldung, propertyDetails);
  const petChoice = propertyDetails.petPolicy === undefined && petsAllowed ? "welcome" : propertyDetails.petPolicy;

  return (
    <form data-publishing-editor aria-busy={saving || photosBusy} data-edit-state={existing ? JSON.stringify([allowPublicSharing, currency, title, description, summary, swapDestination, offerSwap, onlySwap, addressCity, neighbourhood, streetArea, roomType, flatmateCount, maxGuests, fixedStay, priceNight, priceWeek, priceMonth, utilityStatus, hasAdditionalMandatoryCosts, mandatoryCosts, oneTimeCost, recurringCost, recurringCostPeriod, deposit, minNights, maxNights, availabilityPeriods, openEnded, openStart, propertyDetails, flintaOnly, anmeldung, petsAllowed, photoKeys]) : undefined} id={formId} noValidate={Boolean(wizard)} onSubmit={submit} suppressHydrationWarning>
      {flow && (preview ? (
        <>
          {!wizard && <StepBar step={3} back={() => showStep(false)} />}
          <PublishingReview title={title.trim()} media={photoKeys.length > 0 ? (
            <PhotoCarousel variant="card" coverPosition={coverPosition(propertyDetails.coverFraming)}
              urls={photoKeys.map(key => photoUrl(key, 800))} listingTitle={title.trim()} />
          ) : null} price={<>
            <p className="v6-h2 flex items-start gap-1.5 monetary-amount text-petrol"><ListingInfoIcon name={swapOnly ? "swap" : "money"} className="mt-0.5" />{previewPrice.text}</p>
            {previewPrice.qualification && <p className="text-sm text-ink-muted">{previewPrice.qualification}</p>}
            {reviewMember && <ReviewSticker member={reviewMember} mini />}
          </>} facts={[
            { label: "Location", icon: "pin", value: selectedCity ? [publicLocation?.neighbourhood, selectedCity.name,
              !publicLocation?.neighbourhood && countryName(selectedCity.country, locale)].filter(Boolean).join(", ") : cityHint },
            { label: homeTypeCopy.en.label, icon: "house", value: homeTypeCopy[locale].options[roomType] },
            { label: "Availability", icon: "calendar", value: datesAgreed ? null : openEnded ? formatOpenEnded(toDayNumber(openStart), showStayLimits ? Number(minNights) || null : null, locale) : availabilityPeriods.map(b => rentalDateRange(toDayNumber(b.start), toDayNumber(b.end), locale)).join(" · ") },
            { label: "Guests", icon: "capacity", value: maxGuests ? `Suitable for up to ${maxGuests} ${String(maxGuests) === "1" ? "person" : "people"}` : null },
            { label: "Length of stay", icon: "calendar", value: !openEnded && (minNights || maxNights) ? stayLengthLabel(Number(minNights) || null, Number(maxNights) || null) : null },
            { label: "Rent before additional costs", icon: "costs", value: previewAmounts.recurringMandatoryCost
              ? quotedRates(previewAmounts).map(([period, cents]) => formatRate(cents, period, currency, locale)).join(" · ") : null },
            { label: "Utilities", icon: "utilities", value: !swapOnly && utilityStatus && utilityLabels[utilityStatus] },
            { label: "Mandatory recurring costs", icon: "costs", value: previewAmounts.recurringMandatoryCost && formatRate(
              previewAmounts.recurringMandatoryCost.cents, previewAmounts.recurringMandatoryCost.period, currency, locale) },
            { label: "Mandatory one-time costs", icon: "costs", value: previewAmounts.oneTimeMandatoryCostCents
              ? formatRate(previewAmounts.oneTimeMandatoryCostCents, "total", currency, locale, true) : null },
            { label: "Additional cost details", icon: "document", value: !swapOnly && hasAdditionalMandatoryCosts ? mandatoryCosts.trim() : null },
            { label: "Refundable deposit", icon: "costs", value: !swapOnly && rateCents(deposit) ? formatMoney(rateCents(deposit)!, currency, true, locale) : null },
            { label: "Floor area", icon: "floor-plan", value: propertyDetails.sizeSqm != null && `${propertyDetails.sizeSqm} m²` },
            { label: "Bedrooms", icon: "bedrooms", value: propertyDetails.bedrooms?.toString() },
            { label: "Furnishing", icon: "armchair", value: propertyDetails.furnishing },
            { label: "Smoking indoors", icon: propertyDetails.smoking === "Not allowed" ? "smoke-free" : "smoking", value: propertyDetails.smoking },
            { label: "Floor", icon: "floor-level", value: propertyDetails.floor },
            { label: "Sharing", icon: "people", value: roomType === "shared" && propertyDetails.sharedLiving },
            ...propertyDetails.amenities.map(amenity => ({
              label: amenityLabels[amenity], icon: amenityFactIcons[amenity], value: "Included",
            })),
            { label: "Preferences", icon: "preferences", value: flintaOnly && "FLINTA*" },
            { label: "Anmeldung", icon: "document", value: hasAnmeldung(country) && registration !== "unspecified" && addressRegistrationLabel(registration, locale) },
            { label: "Pets", icon: "paw", value: propertyDetails.petPolicy === "by_agreement" ? "By agreement"
              : propertyDetails.petPolicy === "not_allowed" ? "Not allowed" : petsAllowed || propertyDetails.petPolicy === "welcome" ? "Welcome" : null },
            { label: "To look after", icon: "paw", value: propertyDetails.care?.map(care => careLabels[care]).join(" · ") },
            { label: "Home swap", icon: "swap", value: offerSwap && swapDestination.trim() },
          ]}>
            {summary.trim() && summary.trim() !== description.trim() && <p className="break-words text-sm font-medium">{summary}</p>}
            {description.trim() && <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-ink-soft">{description}</p>}
          </PublishingReview>
          <ReviewPrivacy offer>
            {publicSharingOption}
          </ReviewPrivacy>
        </>
      ) : !wizard && (
        <>
          <StepBar step={2} back="/post" />
          <h1 className="v6-h1">Tell us about your home.</h1>
          <p className="mt-2 text-[0.9375rem] text-ink-muted">People will message you directly on Telegram.</p>
        </>
      ))}

      <div hidden={preview} className={flow && !wizard ? "mt-8 space-y-6" : "space-y-6"}>
      <div data-publishing-step hidden={Boolean(wizard && wizard.step !== 0)} className="space-y-6">
      {changesRestored && <p role="status" className="mb-4 border border-petrol bg-petrol-tint px-3 py-2 text-sm">
        We kept the changes you couldn’t save last time. To go back to your published post, choose Cancel and then Discard changes.
      </p>}
      {!existing && (aiEnabled || wizard) && <AIPublishingInput<ListingDraft> kind="offer" descriptionLimit={4000}
        enabled={aiEnabled} entryVisible={choosingMethod} post={sourceText} onTextChange={setSourceText}
        onDraft={draft => { applyDraft(draft); showEntry(false); setError(null); }}
        onManual={() => { showEntry(false); setError(null); }}
        onEditText={() => showEntry(true)} onReview={setReviewExtraction} onBusy={wizard?.setBusy}
        onClarify={wizard?.onEditStep ? ({ step, target }) => wizard.onEditStep?.(step, target) : undefined}
        missing={clarifications} />}
      <div hidden={choosingMethod} className="space-y-6">
      <Section title="The place">
        <div>
          <label className="label" htmlFor="title">Title</label>
          <input suppressHydrationWarning id="title" required aria-invalid={titleTooLong}
                 aria-describedby={titleTooLong ? "title-hint title-count title-error" : "title-hint title-count"} className="field" value={title}
                 onChange={(e) => setTitle(e.target.value)}
                 placeholder="Sunny room in Neukölln, quiet courtyard" />
          <div className="mt-1 flex flex-wrap justify-between gap-x-3 text-xs text-ink-muted">
            <span id="title-hint">Keep it short and give your home a little character.</span>
            <span id="title-count" className="tabular-nums">{offerTitleLength(title)} / {OFFER_TITLE_LIMIT}</span>
          </div>
          {titleTooLong && <p id="title-error" className="mt-1 text-sm text-petrol">{OFFER_TITLE_TOO_LONG}</p>}
          {hint("title")}
        </div>

        {existing?.summary && <div>
          <label className="label" htmlFor="summary">Short description <span className="font-normal text-ink-faint">(optional)</span></label>
          <input suppressHydrationWarning id="summary" maxLength={160} className="field" value={summary}
                 onChange={(e) => setSummary(e.target.value)}
                 placeholder="Bright room with a balcony, two calm flatmates, close to the canal" />
          <p className="mt-1 text-xs text-ink-faint">
            Members see this above your description. Leave out your address and names.
            <span className="float-right tabular-nums">{summary.length}/160</span>
          </p>
        </div>}

        <div>
          <label className="label" htmlFor="description">Description</label>
          <textarea suppressHydrationWarning id="description" rows={6} maxLength={4000} className="field publishing-offer-description resize-y"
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
          <PlaceInput key={`${cityHint}:${draftRestored}`} id="offer-city" place={addressCity} initialText={useExistingCity && existing ? `${existing.city}, ${countryName(existing.country, de ? "de" : "en")}` : unselectedCity || cityHint}
            onTextChange={wizard ? setUnselectedCity : undefined}
            required
            placeholder={de ? "Stadt eingeben…" : "Enter a city…"}
            onEdit={() => setUseExistingCity(false)}
            onChange={city => {
              const previousName = addressCity?.name ?? cityHint;
              const previousCountry = addressCity?.country ?? existing?.country ?? start?.country;
              const sameCity = city && city.name.localeCompare(previousName, undefined, { sensitivity: "base" }) === 0
                && (!previousCountry || previousCountry === city.country);
              setAddressCity(city);
              // Without a city before, the neighbourhood comes from the member's text and waits for this choice.
              if (!sameCity && previousName) {
                setNeighbourhood("");
                setStreetArea(null);
              }
              const nextCountry = city?.country ?? existing?.country ?? null;
              // Prices read from the member's text are already in the currency of the city it names.
              const pricesFromText = reviewExtraction && country === null && sameCity && !namesOtherCurrency(sourceText, currencyFor(nextCountry));
              if (!existing && !pricesFromText && currencyFor(nextCountry) !== currency && (fixedStay || priceNight || priceWeek || priceMonth || Number(deposit) > 0)) {
                setFixedStay("");
                setPriceNight("");
                setPriceWeek("");
                setPriceMonth("");
                setDeposit("0");
                setMandatoryCosts("");
                setRecurringCost("");
                setOneTimeCost("");
                setCurrencyReview(true);
              }
              setCountry(nextCountry);
            }} />
        </div>
        {selectedCity && <StreetInput key={`street:${selectedCity.name}|${selectedCity.country}`} city={selectedCity}
          area={streetArea} onChange={setStreetArea}
          neighbourhood={availableAreas.includes(neighbourhood) ? neighbourhood : ""} onNeighbourhood={setNeighbourhood} hasNeighbourhoods={availableAreas.length > 0} />}
        {/* After the street, which usually answers it. */}
        {selectedCity && availableAreas.length > 0 && <div data-validation-anchor>
          {hint("offer-neighbourhood")}
          <OfferNeighbourhood key={`${selectedCity.name}|${selectedCity.country}`} options={availableAreas} de={de} onChange={setNeighbourhood}
            value={availableAreas.includes(neighbourhood) ? neighbourhood : areaMissing ? "" : otherNeighbourhood} />
        </div>}
        {reviewExtraction && !selectedCity && neighbourhood && neighbourhood !== otherNeighbourhood && <p className="text-sm text-ink-muted">
          {de ? `Vorgeschlagener Stadtteil: ${neighbourhood}. Bitte bestätige zuerst die Stadt.`
            : `Suggested neighbourhood: ${neighbourhood}. Confirm the city first.`}
        </p>}
        <p className="text-xs italic text-ink-muted">{de ? "Deine genaue Adresse kannst du später privat teilen." : "You can share your exact address privately later."}</p>
      </Section>
        <Section title={de ? "Zeig uns dein Zuhause." : "Show us your home."}><div id="publishing-photos">
          <PhotoUploader showPublishingRequirement keepPhoto={existing?.status === "published"} keys={photoKeys} framing={propertyDetails.coverFraming} framings={propertyDetails.photoFramings}
            onChange={(keys, coverFraming, photoFramings) => {
              setPhotoKeys(keys);
              setPropertyDetails(details => ({ ...details, coverFraming, photoFramings }));
            }}
            onUploadFailure={wizard?.setDraftUploadFailure}
            onBusyChange={next => { setPhotosBusy(next); wizard?.setDraftUploadBusy?.(next); }} />
          {!existing && !wizard && <div className="mt-2">
            <button type="button" className="v6-link min-h-11 text-sm" disabled={saving || photosBusy} onClick={saveDraft}>Save draft</button>
            {draftStatus && <p role="status" className="text-sm text-ink-muted">{draftStatus}</p>}
          </div>}
        </div></Section>

      </div>
      </div>
      <div data-publishing-step hidden={Boolean(choosingMethod || (wizard && wizard.step !== 0))} className="space-y-6">
      <Section title="About your home">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="roomType">{homeTypeCopy.en.label}</label>
            <RetroDropdown id="roomType" className="flex w-full" label={homeTypeCopy.en.label} value={roomType}
              onChange={value => setRoomType(value as "whole_flat" | "shared")} options={[
                { value: "whole_flat", label: homeTypeCopy.en.options.whole_flat },
                { value: "shared", label: homeTypeCopy.en.options.shared },
              ]} />
          </div>

          {existing && roomType === "shared" && (
            <div>
              <label className="label" htmlFor="flatmates">People already living there</label>
              <input suppressHydrationWarning id="flatmates" type="number" min={0} max={20} className="field"
                     value={flatmateCount} onChange={(e) => setFlatmateCount(e.target.value)} />
            </div>
          )}

          <div id="publishing-capacity">
            {hint("publishing-capacity")}
            <PeopleCounter label={de ? "Geeignet für bis zu" : "Suitable for up to"}
              value={maxGuests} onChange={setMaxGuests} de={de} />
          </div>
        </div>

        <SwapQuestion checked={offerSwap} onChange={setOfferSwap} de={de}>
          <div>
            <label className="label" htmlFor="swap-destination">{de ? "Wo würdest du gerne wohnen?" : "Where would you like to stay?"}</label>
            <SwapPlaces key={String(draftRestored)} id="swap-destination" value={swapDestination} onChange={setSwapDestination} de={de} />
          </div>
          <label className="flex min-h-11 items-center gap-2 text-sm">
            <input type="checkbox" checked={onlySwap} onChange={event => chooseOnlySwap(event.target.checked)} />
            Only as a swap, not for rent
          </label>
        </SwapQuestion>
      </Section>

      <Section title="Availability">
        <ChoiceButtons label="Availability" value={openEnded ? "open" : "fixed"}
          options={[{ value: "fixed", label: "Fixed dates" }, { value: "open", label: swapOnly ? "Agree on dates" : "No end date" }]}
          onChange={next => {
            setOpenEnded(next === "open");
            if (!swapOnly && next === "open") {
              setFixedStay("");
              if (!openStart) setOpenStart(availabilityPeriods[0]?.start ?? "");
            }
          }} />
        <div id="publishing-availability">{hint("publishing-availability")}
          {confirmDates && <ConfirmDraftDates onConfirm={() => setDatesToConfirm(null)} />}
          {datesAgreed ? <p className="text-sm text-ink-muted">You and the other member find dates that suit you both.</p> : openEnded ? <label className="label block">Available from
            <input id="open-start" type="date" className="field" required value={openStart} onChange={event => setOpenStart(event.target.value)} />
          </label> : <AvailabilityEditor periods={availabilityPeriods} onChange={setAvailabilityPeriods} existing={Boolean(existing)} de={de} />}
        </div>
        {!datesAgreed && <fieldset>
          <label className="flex min-h-11 items-center gap-2 text-sm">
            <input type="checkbox" checked={showStayLimits} onChange={event => {
              setShowStayLimits(event.target.checked);
              if (!event.target.checked) { setMinNights(""); setMaxNights(""); }
            }} />
            {openEnded ? "Set a minimum stay" : "Set a minimum or maximum stay"}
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
              {!openEnded && <div>
                <label className="label" htmlFor="maxNights">Maximum stay<span className="sr-only"> in nights</span></label>
                <div className="relative">
                  <input id="maxNights" type="text" inputMode="numeric"
                    className="field !pr-12" placeholder="No maximum"
                    value={maxNights} onChange={event => setMaxNights(event.target.value)} />
                  <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-2 flex items-center text-xs text-ink-muted">nights</span>
                </div>
              </div>}
            </div>
          </>}
        </fieldset>}
      </Section>

      {!swapOnly && <Section title={de ? "Miete und Kosten" : "Rent and costs"}>
        {currencyReview && <p role="status" className="text-sm text-ink-muted">The location changed the currency to {currency}. Enter your rent, deposit and any additional costs again.</p>}
        {existing?.pausedReason === "pricing_review" && <RetroError title="Review your price">
          Your available dates changed. Enter a total for the remaining continuous period,
          or choose nightly, weekly or monthly rent if separate periods remain.
        </RetroError>}
        <div id="publishing-rates" className="space-y-2">
          {hint("publishing-rates")}
          <div className="grid grid-cols-2 items-end gap-2">
            <RateField label="Rent" symbol={symbol} value={mainRate.value} onChange={value => {
              setRentUnit(primaryRate);
              mainRate.update(value);
            }} />
            <RetroDropdown label="Rent unit" className="flex w-full" value={primaryRate}
              onChange={value => {
                const next = availableRateFields.find(rate => rate.unit === value);
                if (!next || next.unit === primaryRate) return;
                setRentUnit(next.unit);
                next.update(mainRate.value);
                mainRate.update("");
              }} options={availableRateFields.filter(rate => rate.unit === primaryRate || (!rate.value && !(rate.unit === "total" && hasOtherRent)))
                .map(rate => ({ value: rate.unit, label: rate.label }))} />
          </div>
          {otherRates.length > 0 && <div className="grid gap-3 sm:grid-cols-2">
            {otherRates.map(rate => <RateField key={rate.unit} label={rate.label} symbol={symbol} value={rate.value}
              placeholder="Optional" onChange={value => { setShowOtherRates(true); rate.update(value); }} />)}
          </div>}
          {!showOtherRates && primaryRate !== "total" && <button type="button" className="v6-link min-h-11"
            onClick={() => setShowOtherRates(true)}>+ Add another rate</button>}
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <label>
            <span className="label">Are utilities included in the rent?</span>
            {hint("publishing-utilities")}
            <RetroDropdown id="publishing-utilities" label="Are utilities included in the rent?" className="flex w-full"
              value={utilityStatus ?? ""} onChange={value => setUtilityStatus(utilityStatuses.find(status => status === value) ?? null)}
              options={[{ value: "", label: "Choose an answer" }, ...utilityStatuses.map(status => ({ value: status, label: utilityLabels[status] }))]} />
          </label>
          <label>
            <span className="label">Are there any additional mandatory costs?</span>
            <RetroDropdown label="Are there any additional mandatory costs?" className="flex w-full"
              value={hasAdditionalMandatoryCosts ? "yes" : "no"} onChange={value => setHasAdditionalMandatoryCosts(value === "yes")}
              options={[{ value: "no", label: "No" }, { value: "yes", label: "Yes" }]} />
          </label>
          {utilityStatus && utilityStatus !== "included" && <p className="text-xs text-ink-muted sm:col-span-2">
            Your post will show that {utilityStatus === "partly_included" ? "some utilities are excluded" : "utilities are excluded"} from the rent.
            If any separate utility charges are mandatory, choose “Yes” for additional mandatory costs and add them.
          </p>}
          {hasAdditionalMandatoryCosts && <>
            <div className="sm:col-span-2">
              <label className="label" htmlFor="publishing-mandatory-costs">What are the costs for?</label>
              {hint("publishing-mandatory-costs")}
              <input id="publishing-mandatory-costs" className="field" maxLength={500} required value={mandatoryCosts}
                onChange={event => setMandatoryCosts(event.target.value)} placeholder="Cleaning" />
              <p className="mt-2 text-xs text-ink-muted">Enter at least one amount below. An estimate is fine.</p>
            </div>
            <div>
              <label className="label" htmlFor="publishing-recurring-cost">Regular costs</label>
              {hint("publishing-recurring-cost")}
              <div className="flex flex-wrap gap-2 [&>span]:order-1 [&>span]:basis-full">
                <input id="publishing-recurring-cost" className="field min-w-0 flex-1" type="number" min="0.01" step="0.01"
                  value={recurringCost} onChange={event => setRecurringCost(event.target.value)} />
                <RetroDropdown label="How often regular costs are due" value={recurringCostPeriod}
                  onChange={value => { if (value === "night" || value === "week" || value === "month") setRecurringCostPeriod(value); }}
                  options={[{ value: "night", label: "Per night" }, { value: "week", label: "Per week" }, { value: "month", label: "Per month" }]} />
              </div>
              <p className="mt-2 text-xs text-ink-muted">Enter the total of all mandatory regular costs in {currency}. Leave out anything already in the rent and any refundable deposit.</p>
            </div>
            <div>
              <label className="label" htmlFor="publishing-one-time-cost">One-time cost</label>
              <input id="publishing-one-time-cost" className="field" type="number" min="0.01" step="0.01"
                value={oneTimeCost} onChange={event => setOneTimeCost(event.target.value)} />
            </div>
            {previewPrice.text && <p className="text-sm text-petrol sm:col-span-2">
              {previewLabel} · {previewPrice.text}
              {previewPrice.qualification && <span className="block text-xs text-ink-muted">{previewPrice.qualification}</span>}
            </p>}
          </>}
        </div>
        <div className="relative sm:max-w-48">
          <label className="label" htmlFor="deposit">Deposit</label>
          <input suppressHydrationWarning id="deposit" type="number" min={0} step="1" className="field pr-12" placeholder="None"
                 value={deposit === "0" ? "" : deposit} onChange={(e) => setDeposit(e.target.value || "0")} />
          <span className="absolute bottom-3 right-3 text-sm text-ink-faint">{symbol}</span>
        </div>
      </Section>}

      <PropertyDetailsFields details={propertyDetails} onChange={setPropertyDetails} legacy={Boolean(existing)}
        moreAnswers={[hasAnmeldung(country) && registration !== "unspecified", petChoice, propertyDetails.smoking].filter(Boolean).length}>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {hasAnmeldung(country) && <div>
            <label className="label" htmlFor="offer-address-registration" title={registrationCopy.question}>{registrationCopy.label}</label>
            <RetroDropdown id="offer-address-registration" label={registrationCopy.label} className="flex w-full"
              value={registration}
              onChange={next => {
                const status = next as RegistrationStatus;
                const possible = status === "possible";
                setAnmeldung(possible);
                setPropertyDetails(details => ({
                  ...details,
                  registrationPossible: status === "unavailable" ? false : possible ? true : null,
                  registrationByArrangement: status === "arrangement" ? true : undefined,
                }));
              }}
              options={([
                "possible", "unavailable", "arrangement", "unspecified",
              ] as const).map(value => ({ value, label: registrationCopy[value] }))} />
          </div>}
          <label>
            <span className="label">Pets</span>
            <RetroDropdown label="Pets" className="flex w-full"
              value={petChoice ?? ""}
              onChange={value => {
                const petPolicy = value as PropertyDetails["petPolicy"] | "";
                setPetsAllowed(petPolicy === "welcome");
                setPropertyDetails({ ...propertyDetails, petPolicy: petPolicy || null });
              }} options={[{ value: "", label: "Not specified" }, { value: "welcome", label: "Welcome" },
                { value: "by_agreement", label: "By agreement" }, { value: "not_allowed", label: "Not allowed" }]} />
          </label>
          <label>
            <span className="label">Smoking indoors</span>
            <RetroDropdown label="Smoking indoors" className="flex w-full" value={propertyDetails.smoking ?? ""}
              onChange={value => setPropertyDetails({ ...propertyDetails, smoking: (value || null) as PropertyDetails["smoking"] })}
              options={[{ value: "", label: "Not specified" }, { value: "Allowed", label: "Allowed" },
                { value: "Not allowed", label: "Not allowed" },
                ...(propertyDetails.smoking === "Ask me" ? [{ value: "Ask me", label: "Ask me" }] : [])]} />
          </label>
        </div>
      </PropertyDetailsFields>

      {(roomType === "shared" || flintaOnly) && <details>
        <AccordionSummary>Living together</AccordionSummary>
        <div className="space-y-3 pt-2">
          {(roomType === "shared" || existing?.flintaOnly) && <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={flintaOnly} onChange={event => setFlintaOnly(event.target.checked)} />
            FLINTA-only household
          </label>}
          {roomType === "shared" && <label className="block">
            <span className="label">What is it like to live with you?</span>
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
        <fieldset className="mt-6 space-y-3 border-t border-line pb-3 pt-4">
          <legend className="text-sm text-ink-muted">{confirmations.explanation}</legend>
          <div className="space-y-1">
            <label className="flex items-start gap-3 text-sm">
              <input id="home-offer-declaration" type="checkbox" className="mt-1 size-4 shrink-0"
                checked={personalHome && authorisedToRent} aria-required="true"
                onChange={event => {
                  setPersonalHome(event.target.checked);
                  setAuthorisedToRent(event.target.checked);
                }} />
              {confirmations.declaration}
            </label>
            <a className="v6-link ml-7 inline-flex min-h-11 items-center text-sm underline"
              href={`${homeSharingGuideHref(de ? "de" : "en")}#safe-home-permission`}
              target="_blank" rel="noopener noreferrer">
              {confirmations.guide}
            </a>
          </div>
        </fieldset>
      )}
      <div ref={errorBox} className="scroll-mb-3">{error && (
        <RetroError className="mt-6" title={overLimit ? "You already have two homes online." : needsPublishingAccess ? "Publishing access needed" : undefined}>
          {overLimit ? <PostLimitHelp kind="offer" onManagePosts={overLimit.onManagePosts} /> : <p>{error}</p>}
          {error === TOO_MANY_LISTINGS && !overLimit && <MyPostsLink className="v6-link mt-2 inline-flex min-h-11 items-center">Manage my posts</MyPostsLink>}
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
      )}</div>


      {/* Cancel goes somewhere fixed: "back" depended on browser history and
          sometimes went nowhere, or to a stale page. */}
      {existing && <div className="mt-5 space-y-3">{publicSharingOption}</div>}
      {existing ? (
        <EditPostActions formId={formId} cancelHref={withMyPostsOrigin("/my-posts", fromMyPosts)} saving={saving} disabled={saving || photosBusy} />
      ) : <div hidden={Boolean(wizard)} className={wizard ? "" : "btn-row mt-8"}>
        {preview ? (
          <button type="button" onClick={() => showStep(false)} className="btn btn-secondary">Back to editing</button>
        ) : (
          <Link href="/" className="btn btn-secondary">Cancel</Link>
        )}
        <button type="submit" disabled={saving || photosBusy} className="btn btn-primary">
          {saving ? "Publishing…" : preview ? "Publish your home" : "Preview post"}
        </button>
      </div>}
    </form>
  );
}

/** One rate. Blank means the host doesn't offer that period. */
function RateField({ label, symbol, value, onChange, placeholder }:
  { label: string; symbol: string; value: string; onChange: (v: string) => void; placeholder?: string }) {
  return (
    <label className="block">
      <span className="label">{label}</span>
      <div className="relative">
        <input suppressHydrationWarning aria-label={label} type="number" min={0} step="0.01" className="field pr-12" value={value}
               placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
        <span className="absolute right-3 top-1/2 -translate-y-1/2 text-sm text-ink-faint">{symbol}</span>
      </div>
    </label>
  );
}
