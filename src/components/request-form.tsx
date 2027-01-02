"use client";

import { draftHref } from "@/lib/account-draft-types";

import { returnFromPostEditor } from "./post-edit-link";

import { searchAlertIssue, SearchAlertFields, SearchAlertInvitation, type SearchAlertChoice, type SearchAlertOptions } from "./search-alert-settings";
import { formatOpenEnded } from "@/lib/open-ended-availability";
import { RetroDropdown } from "@/components/retro-dropdown";

import { trackLaunchEvent } from "@/lib/launch-analytics";

import { SearchFilter } from "@/components/v6/search-filter";
import { amenityLabels, retainedHomeFeatures, type HomeAmenity } from "@/lib/property-details";
import { AccordionSummary } from "@/components/v6/accordion-summary";

import { MyPostsLink } from "@/components/my-posts-back";
import { withMyPostsOrigin } from "@/lib/my-posts-navigation";

import { homeTypeCopy } from "@/lib/home-type-copy";

import { formatFlexibleDuration, validFlexibleDuration, type FlexibleDuration } from "@/lib/flexible-search";
import { normaliseRequestPeriods } from "@/lib/request-periods";
import { scrollPageToTop } from "@/lib/app-scroll";
import { requestPeriods } from "@/lib/request-periods";
import { TOO_MANY_SEARCHES } from "@/lib/request-rules";
import { orderDateInputs } from "@/lib/dates";

import { publishingGateFailed, publishingStep, reportPublishingIssue, type PublishingGateResponse, type PublishingSteps } from "@/lib/publishing-steps";

import { periodsOverlap } from "@/lib/availability";
import { AvailabilityPeriod } from "./stay-end-field";
import { PreferredNeighbourhoods } from "./publishing-neighbourhoods";
import { RetroError } from "@/components/v6/retro-error";
import Link from "next/link";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { clearPublishingDraft, readPublishingDraft, savePublishingDraft } from "@/lib/membership-draft";
import { useRouter, useSearchParams } from "next/navigation";
import { toDayNumber, fromDayNumber } from "@/lib/dates";
import { boxAround } from "@/lib/geo";
import type { HousingRequest } from "@/lib/requests";
import { REQUEST_NOTE_MAX } from "@/lib/request-rules";
import { offerTitleLength } from "@/lib/offer-title";
import { SEARCH_TITLE_LIMIT, SEARCH_TITLE_TOO_LONG, searchTitleExceedsLimit } from "@/lib/search-title";
import { areasFor, normaliseNeighbourhoods } from "@/lib/areas";
import { budgetCurrencies, currencyFor, currencyOptions, namesOtherCurrency, supportedCurrencies } from "@/lib/currency";
import type { PlaceSuggestion } from "@/lib/geo";
import type { PostPrefill } from "@/lib/post-prefill";
import { usePublishingExtraction } from "./use-publishing-extraction";
import { CONFIRM_DRAFT_DATES, ConfirmDraftDates } from "./confirm-draft-dates";
import { AIPublishingInput, type ClarificationItem } from "./ai-publishing-input";
import type { SearchListingDraft } from "@/lib/listing-draft";
import { PlaceInput } from "./place-input";
import { formatRange } from "@/lib/dates";
import { PeopleCounter } from "./people-counter";
import { EditPostActions } from "./edit-post-actions";
import { ChoiceButtons } from "./choice-buttons";
import { SwapQuestion } from "./swap-question";
import { PublishingSection as Section } from "./publishing-section";
import { formatRate } from "@/lib/pricing";
import { publishedSearchHomeTypes, searchCardTitle } from "@/lib/home-type-copy";
import { ListingInfoIcon } from "@/components/listing-info-icon";
import { PostLimitHelp } from "./post-limit-notice";
import { PublicSharingOption } from "./public-sharing-option";
import { PublishingReview, ReviewPrivacy, ReviewSticker, type ReviewMember } from "./publishing-review";
import { StepBar } from "./v6/post-steps";

type RoomType = "whole_flat" | "shared" | "either";
type Period = "night" | "week" | "month" | "total";

/** One of the member's own published places, for offering a swap (local draft). */
export interface OwnPlace { id: number; title: string; city: string }

/** Posting a request, or editing one when `existing` is given. */
export function RequestForm({ existing, fromMyPosts, returnHref, aiEnabled = false, ownPlaces = [], prefill, wizard, onAdvance, reviewMember, searchAlerts: initialSearchAlerts }: {
  existing?: HousingRequest; aiEnabled?: boolean; ownPlaces?: OwnPlace[];
  /** A search carried over from the results, for a new post. */
  prefill?: PostPrefill;
  wizard?: PublishingSteps;
  reviewMember?: ReviewMember;
  searchAlerts?: SearchAlertOptions;
  onAdvance?: () => void;
  fromMyPosts?: string | null;
  returnHref?: string;
}) {
  const [allowPublicSharing, setAllowPublicSharing] = useState(existing?.allowPublicSharing ?? false);
  const router = useRouter();
  const ownFormId = useId();
  const formId = wizard?.formId ?? ownFormId;
  const de = useSearchParams().get("lang") === "de";
  const today = useMemo(() => new Date().toISOString().slice(0, 10), []);
  const e = existing;
  const [alert, setAlert] = useState<SearchAlertChoice>({
    mode: existing?.matchNotificationTransport ? existing.matchNotificationMode : "off",
    transport: existing?.matchNotificationTransport ?? null,
  });
  const p = existing ? undefined : prefill;

  const prefillStart = p?.from ?? p?.openStart ?? p?.stay?.earliest;
  const prefillEnd = p?.until ?? p?.stay?.latest;
  const existingRanges = e?.flexibleDuration ? [{ startDay: e.checkIn, endDay: e.checkOut! }] : e ? requestPeriods(e) : [];
  const [openEnded, setOpenEnded] = useState(e ? e.checkOut === null : p?.openStart !== undefined);
  const [openMinimum, setOpenMinimum] = useState(e?.openEndedMinimumNights?.toString() ?? "");
  const [alertStatus, setAlertStatus] = useState<SearchAlertOptions | null>(null);
  const searchAlerts = initialSearchAlerts && (alertStatus ?? initialSearchAlerts);
  const [checkIn, setCheckIn] = useState(e?.checkOut === null ? fromDayNumber(e.checkIn) : existingRanges[0] ? fromDayNumber(existingRanges[0].startDay) : prefillStart != null ? fromDayNumber(prefillStart) : "");
  const [checkOut, setCheckOut] = useState(existingRanges[0] ? fromDayNumber(existingRanges[0].endDay) : prefillEnd != null ? fromDayNumber(prefillEnd) : "");

  function editDates(start: string, end: string) {
    const [first, last] = orderDateInputs(start, end);
    setCheckIn(first);
    setCheckOut(last);
  }

  const [flexibleMode, setFlexibleMode] = useState(Boolean(e?.flexibleDuration || p?.stay));
  const [duration, setDuration] = useState<FlexibleDuration>(e?.flexibleDuration ?? {
    unit: p?.stay?.unit ?? "month", desired: p?.stay?.amount ?? 0, minimum: null, maximum: null,
  });
  const [showStayLimits, setShowStayLimits] = useState(false);
  const stayLimitsShown = showStayLimits || duration.minimum !== null || duration.maximum !== null;
  const [datesFlexible, setDatesFlexible] = useState(e?.flexibleDuration ? false : e?.datesFlexible ?? false);
  const [place, setPlace] = useState<PlaceSuggestion | null>(e ? {
    name: e.city, label: e.city, country: e.country, lat: e.cityLat, lng: e.cityLng,
    bbox: boxAround(e.cityLat, e.cityLng),
  } : p?.city && p.country && p.near ? {
    name: p.city, label: p.place ?? p.city, country: p.country, lat: p.near.lat, lng: p.near.lng,
    bbox: boxAround(p.near.lat, p.near.lng),
  } : null);
  const [areas, setAreas] = useState<string[]>(e?.areas ?? p?.searchAreas ?? []);
  const [title, setTitle] = useState(e?.title ?? "");
  const titleTooLong = searchTitleExceedsLimit(title);
  const [note, setNote] = useState(e?.note ?? "");
  const [roomType, setRoomType] = useState<RoomType>(e?.roomType ?? p?.roomType ?? "either");
  const [guests, setGuests] = useState(String(e?.guests ?? p?.guests ?? 1));
  const [withChildren, setWithChildren] = useState(e?.withChildren ?? false);
  const [withPets, setWithPets] = useState(e?.withPets ?? false);
  const [budget, setBudget] = useState(e?.maxBudgetCents != null ? String(e.maxBudgetCents / 100) : p?.price ? String(p.price.amount) : "");
  const [budgetPeriod, setBudgetPeriod] = useState<Period>(e?.budgetPeriod ?? p?.price?.period ?? "month");
  const [preferredAmenities, setPreferredAmenities] = useState<HomeAmenity[]>(e?.preferredAmenities ?? p?.preferredAmenities ?? []);
  const [needsAnmeldung, setNeedsAnmeldung] = useState(e?.needsAnmeldung ?? false);
  const [flintaOnly, setFlintaOnly] = useState(e?.flintaOnly ?? false);
  // LOCAL DRAFT: offer one of your own places as a swap.
  const [offerSwap, setOfferSwap] = useState(e ? e.swapListingId != null : Boolean(p?.searchSwap && ownPlaces.length));
  const [swapListingId, setSwapListingId] = useState<number | null>(
    e?.swapListingId ?? (ownPlaces.length === 1 ? ownPlaces[0].id : null));
  const swapPlace = offerSwap ? ownPlaces.find((p) => p.id === swapListingId) ?? null : null;

  const [unselectedCity, setUnselectedCity] = useState("");
  const [suggestedCity, setSuggestedCity] = useState(p?.city ?? "");
  const [suggestedAreas, setSuggestedAreas] = useState<string[]>(p?.searchAreas ?? []);

  const [extraPeriods, setExtraPeriods] = useState<SearchListingDraft["periods"]>(
    existingRanges.slice(1).map(({ startDay, endDay }) => ({ start: fromDayNumber(startDay), end: fromDayNumber(endDay) })),
  );

  const [periodKeys, setPeriodKeys] = useState<string[]>([]);

  // The dates the member still has to confirm. Changing them counts as confirming.
  const [datesToConfirm, setDatesToConfirm] = useState<string | null>(null);
  const confirmDates = datesToConfirm !== null && datesToConfirm === JSON.stringify(
    openEnded ? [checkIn] : flexibleMode ? [checkIn, checkOut] : [checkIn, checkOut, ...extraPeriods]);

  const apply = usePublishingExtraction({
    location: { place, suggestedCity, suggestedAreas, areas },
    note, periods: { checkIn, checkOut, extraPeriods }, datesFlexible, roomType, guests,
    budget: [budget, budgetPeriod], preferredAmenities, needsAnmeldung, withPets, withChildren, flintaOnly,
  });

  function applyDraft(draft: SearchListingDraft) {
    if (draft.city) apply("location", {
      place: null, suggestedCity: draft.city, suggestedAreas: draft.areas, areas,
    }, value => {
      setPlace(value.place); setSuggestedCity(value.suggestedCity); setSuggestedAreas(value.suggestedAreas);
    });
    if (draft.description) apply("note", draft.description.slice(0, REQUEST_NOTE_MAX), setNote);
    if (draft.openEnded) {
      setOpenEnded(true);
      setFlexibleMode(false);
      setCheckIn(draft.openEnded.start ?? "");
      setOpenMinimum(draft.openEnded.minimumNights?.toString() ?? "");
    } else if (draft.flexibleAvailability) {
      const { start, end, ...stay } = draft.flexibleAvailability;
      setFlexibleMode(true);
      setDuration({ ...stay, desired: stay.desired ?? 0 });
      setCheckIn(start ?? "");
      setCheckOut(end ?? "");
    }
    const [first, ...others] = draft.flexibleAvailability || draft.openEnded ? [] : draft.periods;
    if (first) apply("periods", { checkIn: first.start, checkOut: first.end, extraPeriods: others }, value => {
      editDates(value.checkIn, value.checkOut); setExtraPeriods(value.extraPeriods);
    });
    const { openEnded: open, flexibleAvailability: window } = draft;
    setDatesToConfirm(!draft.datesToConfirm ? null : JSON.stringify(
      open ? [open.start] : window ? [window.start, window.end] : first ? [first.start, first.end, ...others] : null));
    if (draft.datesFlexible !== null) apply("datesFlexible", draft.datesFlexible, setDatesFlexible);
    if (draft.roomType) apply("roomType", draft.roomType, setRoomType);
    if (draft.guests !== null) apply("guests", String(draft.guests), setGuests);
    if (draft.budget !== null && draft.budgetPeriod) apply("budget", [String(draft.budget), draft.budgetPeriod], ([amount, period]) => {
      setBudget(amount); setBudgetPeriod(period as typeof budgetPeriod);
    });
    if (draft.preferredAmenities?.length) apply("preferredAmenities", draft.preferredAmenities, setPreferredAmenities);
    if (draft.needsAnmeldung !== null) apply("needsAnmeldung", draft.needsAnmeldung, setNeedsAnmeldung);
    if (draft.withPets !== null) apply("withPets", draft.withPets, setWithPets);
    if (draft.withChildren != null) apply("withChildren", draft.withChildren, setWithChildren);
    if (draft.flintaOnly != null) apply("flintaOnly", draft.flintaOnly, setFlintaOnly);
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
  // New searches: details (stage 2), then a preview (stage 3) before posting.
  const flow = !e;
  const [pagePreview, setPreview] = useState(false);
  const [methodChosen, setMethodChosen] = useState(false);
  const [sourceText, setSourceText] = useState("");
  const [reviewExtraction, setReviewExtraction] = useState(false);
  const choosingMethod = !existing && (wizard ? wizard.entryVisible : aiEnabled && !methodChosen);
  function showEntry(visible: boolean) {
    if (wizard) wizard.setEntryVisible(visible);
    else setMethodChosen(!visible);
  }
  const preview = wizard ? wizard.step === 1 : pagePreview;
  const showStep = (next: boolean) => { setPreview(next); scrollPageToTop(); };

  const nights =
    checkIn && checkOut
      ? (() => {
          try { return toDayNumber(checkOut) - toDayNumber(checkIn); } catch { return 0; }
        })()
      : 0;
  const invalidDates = Boolean(!openEnded && checkIn && checkOut && nights < 1);
  const durationInvalid = flexibleMode && Boolean(checkIn && checkOut && !invalidDates) && !validFlexibleDuration(duration, {
    startDay: Math.max(toDayNumber(checkIn), toDayNumber(today)), endDay: toDayNumber(checkOut),
  });

  const cityAreas = place ? areasFor(place.name, place.country) : [];
  // The budget is in the currency of the city searched.
  const localCurrency = currencyFor(place?.country);
  const [selectedCurrency, setCurrency] = useState(e?.currency ?? p?.searchBudgetCurrency ?? null);
  const currency = selectedCurrency ?? localCurrency;
  const [reviewBudgetCurrency, setReviewBudgetCurrency] = useState(false);
  const availableCurrencies = currencyOptions([localCurrency, ...budgetCurrencies], [
    ...(e?.currency ? [e.currency] : []),
    ...(selectedCurrency ? [selectedCurrency] : []),
  ]);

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
    if (typeof values.suggestedCity === "string") setSuggestedCity(values.suggestedCity);
    if (Array.isArray(values.suggestedAreas)) setSuggestedAreas(values.suggestedAreas.filter(area => typeof area === "string"));
    if (typeof values.allowPublicSharing === "boolean") setAllowPublicSharing(values.allowPublicSharing);
    if (values.alert && typeof values.alert === "object" && "mode" in values.alert && "transport" in values.alert) {
      const { mode, transport } = values.alert;
      if ((mode === null || mode === "off" || mode === "daily" || mode === "instant") &&
          (transport === null || transport === "email" || transport === "telegram" || transport === "both")) setAlert({ mode, transport });
    }
    if (typeof values.sourceText === "string") setSourceText(values.sourceText);
    if (typeof values.openEnded === "boolean") setOpenEnded(values.openEnded);
    if (typeof values.datesToConfirm === "string") setDatesToConfirm(values.datesToConfirm);
    if (typeof values.openMinimum === "string") setOpenMinimum(values.openMinimum);
    if (typeof values.flexibleMode === "boolean") setFlexibleMode(values.flexibleMode);
    if (values.duration) setDuration(values.duration as FlexibleDuration);
    if ("extraPeriods" in values) setExtraPeriods(values.extraPeriods as typeof extraPeriods);
    if ("checkIn" in values) setCheckIn(values.checkIn as typeof checkIn);
    if ("checkOut" in values) setCheckOut(values.checkOut as typeof checkOut);
    if ("datesFlexible" in values) setDatesFlexible(values.datesFlexible as typeof datesFlexible);
    if ("place" in values) setPlace(values.place as typeof place);
    if ("areas" in values) setAreas(values.areas as typeof areas);
    if (typeof values.title === "string") setTitle(values.title);
    if ("note" in values) setNote(values.note as typeof note);
    if ("roomType" in values) setRoomType(values.roomType as typeof roomType);
    if ("guests" in values) setGuests(values.guests as typeof guests);
    if ("withChildren" in values) setWithChildren(values.withChildren as typeof withChildren);
    if ("withPets" in values) setWithPets(values.withPets as typeof withPets);
    if ("budget" in values) setBudget(values.budget as typeof budget);
    if (typeof values.currency === "string" && supportedCurrencies.includes(values.currency)) setCurrency(values.currency);
    if ("budgetPeriod" in values) setBudgetPeriod(values.budgetPeriod as typeof budgetPeriod);
    if (Array.isArray(values.preferredAmenities)) setPreferredAmenities(retainedHomeFeatures.filter(key => (values.preferredAmenities as unknown[]).includes(key)));
    if ("needsAnmeldung" in values) setNeedsAnmeldung(values.needsAnmeldung as typeof needsAnmeldung);
    if ("flintaOnly" in values) setFlintaOnly(values.flintaOnly as typeof flintaOnly);
    if ("offerSwap" in values) setOfferSwap(values.offerSwap as typeof offerSwap);
    if ("swapListingId" in values) setSwapListingId(values.swapListingId as typeof swapListingId);
  }, []);

  function draftValues() { return { allowPublicSharing, alert, sourceText, unselectedCity, suggestedCity, suggestedAreas, entryVisible: wizard?.entryVisible, reviewExtraction, checkIn, checkOut, extraPeriods, datesFlexible, flexibleMode, duration, openEnded, openMinimum, datesToConfirm, place, areas, title, note, roomType, guests, withChildren, withPets, budget, budgetPeriod, currency, preferredAmenities, needsAnmeldung, flintaOnly, offerSwap, swapListingId }; }

  const serializedDraft = wizard?.onSnapshot && draftRestored ? JSON.stringify(draftValues()) : undefined;
  const onSnapshot = wizard?.onSnapshot;
  useEffect(() => {
    if (serializedDraft !== undefined) onSnapshot?.(serializedDraft);
  }, [onSnapshot, serializedDraft]);

  async function submit(ev: React.FormEvent<HTMLFormElement>) {
    ev.preventDefault();
    const issue = (id: string, message: string) => {
      if (!reportPublishingIssue(ev.currentTarget, id, message)) setError(message);
    };
    setError(null);
    setNeedsPublishingAccess(false);
    if (choosingMethod) { setError("Choose how you’d like to enter your details."); return; }
    if (wizard && !preview && !publishingStep(ev)) return;
    const alertIssue = searchAlerts?.membership && searchAlertIssue(alert, searchAlerts);
    if (alertIssue) { issue(`search-alert-${alertIssue.part}`, alertIssue.message); return; }
    if (!place) {
      issue("place", "Pick the city from the suggestions.");
      return;
    }
    if (!checkIn || !openEnded && (!checkOut || invalidDates)) {
      issue(!checkIn ? "checkIn" : "checkOut", "Pick a move-in date and a move-out date after it.");
      return;
    }

    if (confirmDates) { issue("publishing-confirm-dates", CONFIRM_DRAFT_DATES); return; }

    if (durationInvalid) {
      issue("flexible-desired", "Choose a window that fits your desired stay and check the minimum and maximum durations.");
      return;
    }
    const invalidPeriod = flexibleMode || openEnded ? -1 : extraPeriods.findIndex(({ start, end }) => !start || !end || start >= end);
    if (invalidPeriod !== -1) {
      issue(`publishing-period-${invalidPeriod}-${extraPeriods[invalidPeriod].start ? "end" : "start"}`, "Enter a move-in and later move-out date for this period.");
      return;
    }

    if (!openEnded && !flexibleMode && periodsOverlap([{ start: checkIn, end: checkOut }, ...extraPeriods])) {
      issue("checkIn", "Requested periods can’t overlap.");
      return;
    }

    if (!openEnded && !flexibleMode && budgetPeriod === "total" && budget && normaliseRequestPeriods({
      checkIn, checkOut, requestedPeriods: [{ start: checkIn, end: checkOut }, ...extraPeriods],
    }).length !== 1) {
      issue("publishing-budget", "A total budget applies to one continuous period. Choose a recurring budget for separate periods.");
      return;
    }

    if (offerSwap && !swapPlace) {
      issue("swapListing", "Pick which of your places you'd offer as a swap, or untick the swap.");
      return;
    }

    if (titleTooLong) { issue("search-title", SEARCH_TITLE_TOO_LONG); return; }

    if (flow && !preview) { if (wizard) onAdvance?.(); else showStep(true); return; }

    setSaving(true);
    wizard?.setBusy(true);
    try {
      const endpoint = "/api/requests";
      const originalPath = wizard?.draftPath ?? location.pathname + location.search;
      const previous = readPublishingDraft(wizard?.ownerId);
      const accountDraft = wizard?.saveForPublish ? await wizard.saveForPublish(JSON.stringify(draftValues())) : undefined;
      const key = accountDraft?.id ?? (previous?.path === originalPath && previous.pending ? previous.pending.key : crypto.randomUUID());
      const path = accountDraft ? draftHref("search", accountDraft.id) : originalPath;
      const payload = JSON.stringify({
        ...(accountDraft && { accountDraft }),
        allowPublicSharing,
        city: place.name, country: place.country, cityLat: place.lat, cityLng: place.lng,
        checkIn, checkOut: openEnded ? null : checkOut,
        openEndedMinimumNights: openEnded && openMinimum ? Number(openMinimum) : null,
        requestedPeriods: flexibleMode || openEnded ? undefined : [{ start: checkIn, end: checkOut }, ...extraPeriods],
        flexibleDuration: flexibleMode ? duration : null, datesFlexible: flexibleMode || datesFlexible, areas, title: title.trim() || null, note: note.trim() || null, roomType,
        guests: Number(guests), withChildren, withPets,
        maxBudgetCents: budget ? Math.round(Number(budget) * 100) : null,
        budgetPeriod: openEnded && budgetPeriod === "total" ? "month" : budgetPeriod, currency, preferredAmenities, needsAnmeldung: needsAnmeldung && place.country === "DE", flintaOnly,
        swapListingId: swapPlace?.id ?? null,
        ...(searchAlerts?.membership && { matchNotificationMode: alert.mode, matchNotificationTransport: alert.transport }),
      });
      const response = await fetch(e ? `${endpoint}/${e.id}` : endpoint, {
        method: e ? "PUT" : "POST",
        headers: { "Content-Type": "application/json", ...(!e ? { "Idempotency-Key": key } : {}) },
        body: payload,
      });

      const body = (await response.json()) as PublishingGateResponse;
      if (!response.ok) {
        setNeedsPublishingAccess(body.needsPublishingMembership === true);
        const gate = wizard && publishingGateFailed(response.status, body);
        if (body.needsPublishingMembership || body.needsIdCheck || gate) savePublishingDraft(draftValues(), path, wizard?.ownerId, body.needsPublishingMembership && !e ? { endpoint, payload, key } : undefined);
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
      else router.push(e ? withMyPostsOrigin(`/requests/${body.id}`, fromMyPosts) : `/explore?mine=${body.id}&posted=${body.id}`);
    } catch {
      showError("Couldn’t save your post. Please try again.");
    } finally {
      setSaving(false);
      wizard?.setBusy(false);
    }
  }


  const clarifications = ([
          (!checkIn || !openEnded && (!checkOut || invalidDates)) && { label: "Confirm your move-in and move-out dates.", target: !checkIn ? "checkIn" : "checkOut", step: 0 },
          confirmDates && { label: CONFIRM_DRAFT_DATES, target: "publishing-confirm-dates", step: 0 },
          durationInvalid && { label: "Confirm the desired stay and any minimum or maximum.", target: "flexible-desired", step: 0 },
          !place && { label: "Confirm the city using the location suggestions.", target: "place", step: 0 },
        ] satisfies (false | ClarificationItem)[]).filter((item) => item !== false);
  function hint(target: string) {
    const issue = reviewExtraction && clarifications.find(item => item.target === target);
    return issue && <p className="publishing-clarification mt-1 text-xs text-petrol">{issue.label}</p>;
  }

  // Publishing saves the draft first, so a new post refused for the limit is always kept.
  const overLimit = error === TOO_MANY_SEARCHES && wizard;
  const publicSharingOption = <PublicSharingOption checked={allowPublicSharing} onChange={setAllowPublicSharing} />;
  return (
    <form data-publishing-editor aria-busy={saving} data-edit-state={e ? JSON.stringify([allowPublicSharing, currency, place, areas, title, note, checkIn, checkOut, extraPeriods, datesFlexible, flexibleMode, duration, openEnded, openMinimum, roomType, guests, withChildren, withPets, budget, budgetPeriod, currency, preferredAmenities, needsAnmeldung, flintaOnly, offerSwap, swapListingId, alert]) : undefined} id={formId} noValidate={Boolean(wizard)} onSubmit={submit} suppressHydrationWarning>
      {flow && (preview ? (
        <>
          {!wizard && <StepBar step={3} back={() => showStep(false)} />}
          <PublishingReview
            title={title.trim() ? title.trim() : reviewMember?.name?.trim()
              ? `${reviewMember.name.trim().split(/\s+/)[0]} is looking for a home in ${place?.name ?? "your chosen city"}.`
              : `Looking for a home in ${place?.name ?? "your chosen city"}.`}
            media={reviewMember && <ReviewSticker member={reviewMember} />}
            price={budget && <p className="v6-h2 flex items-start gap-1.5 monetary-amount text-petrol"><ListingInfoIcon name="money" className="mt-0.5" />Up to {formatRate(Math.round(Number(budget) * 100), budgetPeriod, currency, de ? "de" : "en", budgetPeriod === "total")}</p>}
            facts={[
              { label: "Preferred location", icon: "pin", value: [place?.name, ...areas].filter(Boolean).join(" · ") },
              { label: "Requested dates", icon: "calendar", value: openEnded ? formatOpenEnded(toDayNumber(checkIn), Number(openMinimum) || null, de ? "de" : "en") : (flexibleMode || !extraPeriods.length ? [{ start: checkIn, end: checkOut }]
                : [{ start: checkIn, end: checkOut }, ...extraPeriods]).map(({ start, end }) => formatRange(toDayNumber(start), toDayNumber(end), de ? "de" : "en")).join(" · ") },
              { label: "Desired stay", icon: "calendar", value: flexibleMode ? formatFlexibleDuration(duration, de ? "de" : "en") : null },
              { label: homeTypeCopy.en.label, icon: "house", value: publishedSearchHomeTypes[de ? "de" : "en"][roomType] },
              { label: "Number of people", icon: "people", value: `${guests} ${guests === "1" ? "person" : "people"}` },
              { label: "Preferences", icon: "preferences", value: [...preferredAmenities.map(amenity => amenityLabels[amenity]),
                withPets && "Travelling with a pet", needsAnmeldung && place?.country === "DE" && "Needs address registration",
                flintaOnly && "FLINTA*"].filter(Boolean).join(" · ") },
              { label: "Home swap", icon: "swap", value: swapPlace?.title },
            ]}>
            {note.trim() && <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-ink-soft">{note}</p>}
          </PublishingReview>
          <ReviewPrivacy>
            {publicSharingOption}
          </ReviewPrivacy>
        </>
      ) : !wizard && (
        <>
          <StepBar step={2} back="/post" />
          <h1 className="v6-h1">Tell us what you need.</h1>
          <p className="mt-2 text-[0.9375rem] text-ink-muted">
            We&apos;ll show you the places that fit right away. Your published search is visible within the SimbaCasa community.
          </p>
        </>
      ))}

      <div hidden={preview} className={flow && !wizard ? "mt-8 space-y-6" : "space-y-6"}>
      <div data-publishing-step hidden={Boolean(wizard && wizard.step !== 0)} className="space-y-6">
      {changesRestored && <p role="status" className="mb-4 border border-petrol bg-petrol-tint px-3 py-2 text-sm">
        We kept the changes you couldn’t save last time. To go back to your published post, choose Cancel and then Discard changes.
      </p>}
      {!existing && (aiEnabled || wizard) && <AIPublishingInput<SearchListingDraft> kind="search" descriptionLimit={REQUEST_NOTE_MAX}
        enabled={aiEnabled} entryVisible={choosingMethod} post={sourceText} onTextChange={setSourceText}
        onDraft={draft => { applyDraft(draft); showEntry(false); setError(null); }}
        onManual={() => { showEntry(false); setError(null); }}
        onEditText={() => showEntry(true)} onReview={setReviewExtraction} onBusy={wizard?.setBusy}
        onClarify={wizard?.onEditStep ? ({ step, target }) => wizard.onEditStep?.(step, target) : undefined}
        missing={clarifications} />}
      <div hidden={choosingMethod} className="space-y-6">
      <Section title="Where">
        <div data-validation-anchor>
        <label className="sr-only" htmlFor="place">City</label>
        {hint("place")}
        <PlaceInput key={`${suggestedCity}:${draftRestored}`} placeholder={de ? "Stadt eingeben…" : "Enter a city…"} id="place" place={place} initialText={unselectedCity || suggestedCity} onTextChange={wizard ? setUnselectedCity : undefined} required
          onChange={(selected) => {
            // A budget read from the member's text is in the currency of the city it names, unless it says otherwise.
            const cityCurrency = currencyFor(selected?.country);
            const budgetFromText = reviewExtraction && !place && currency === currencyFor(null)
              && selected?.name.localeCompare(suggestedCity, undefined, { sensitivity: "base" }) === 0
              && !namesOtherCurrency(sourceText, cityCurrency);
            if (budget.trim()) setCurrency(budgetFromText ? cityCurrency : currency);
            setPlace(selected);
            const sameCity = selected?.country === place?.country && selected?.name.toLowerCase() === place?.name.toLowerCase();
            const matchesDraftCity = selected?.name.localeCompare(suggestedCity, undefined, { sensitivity: "base" }) === 0;
            if (selected && matchesDraftCity) {
              setAreas(normaliseNeighbourhoods(suggestedAreas, areasFor(selected.name, selected.country)));
            } else if (!sameCity) setAreas([]);
            if (selected) setSuggestedAreas([]);
          }} />
        </div>
        {place && <PreferredNeighbourhoods key={`${place.name}|${place.country}`}
          options={cityAreas} selected={areas} onChange={setAreas} de={de} />}
      </Section>

      <Section title={de ? "Wann" : "When"}>
        <ChoiceButtons label="Dates" value={openEnded ? "open" : flexibleMode ? "flexible" : "fixed"}
          options={[{ value: "fixed", label: "Fixed dates" }, { value: "flexible", label: "Flexible dates" }, { value: "open", label: "No end date" }]}
          onChange={next => {
            setOpenEnded(next === "open");
            setFlexibleMode(next === "flexible");
            if (next === "open" && budgetPeriod === "total") setBudgetPeriod("month");
          }} />
        {confirmDates && <ConfirmDraftDates onConfirm={() => setDatesToConfirm(null)} />}
        {openEnded ? <div className="space-y-3">
          <label className="label block">{datesFlexible ? "Earliest move-in date" : "Move-in date"}
            <input id="checkIn" type="date" className="field" required value={checkIn} onChange={event => setCheckIn(event.target.value)} />
          </label>
          <SearchFilter checked={datesFlexible} onChange={setDatesFlexible} label="I can move in later" />
          <label className="label block">Minimum stay in nights (optional)
            <input id="open-minimum" type="number" min="1" max="2147483647" step="1" className="field" value={openMinimum} onChange={event => setOpenMinimum(event.target.value)} />
          </label>
        </div> : flexibleMode ? <>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="label min-w-0">Earliest move-in date<input id="checkIn" type="date" className="field min-w-0" min={e ? undefined : today} value={checkIn} onChange={event => setCheckIn(event.target.value)} required /></label>
            <label className="label min-w-0">Latest move-out date<input id="checkOut" type="date" className="field min-w-0" min={checkIn || today} value={checkOut} onChange={event => setCheckOut(event.target.value)} required /></label>
            <div className="sm:col-span-2">
              <label className="label" htmlFor="flexible-desired">How long would you like to stay?</label>
              <div className="grid grid-cols-2 gap-2">
                <input id="flexible-desired" type="number" min="1" step="1" className="field min-w-0" value={duration.desired || ""} onChange={event => setDuration({ ...duration, desired: Number(event.target.value) })} required />
                <RetroDropdown label="Nights, weeks or months" value={duration.unit} onChange={unit => setDuration({ ...duration, unit: unit as FlexibleDuration["unit"] })}
                  options={[{ value: "night", label: "Nights" }, { value: "week", label: "Weeks" }, { value: "month", label: "Months" }]} />
              </div>
            </div>
            {stayLimitsShown ? <>
              <label className="label min-w-0">Shortest stay (optional)<input type="number" min="1" step="1" className="field min-w-0" value={duration.minimum ?? ""} onChange={event => setDuration({ ...duration, minimum: event.target.value ? Number(event.target.value) : null })} /></label>
              <label className="label min-w-0">Longest stay (optional)<input type="number" min="1" step="1" className="field min-w-0" value={duration.maximum ?? ""} onChange={event => setDuration({ ...duration, maximum: event.target.value ? Number(event.target.value) : null })} /></label>
            </> : <button type="button" className="v6-link action-text min-h-11 justify-self-start" onClick={() => setShowStayLimits(true)}>+ Shorter or longer is fine too</button>}
          </div>
          {durationInvalid && duration.desired > 0 && <p className="text-sm text-ink-muted">Check that your desired stay fits between these dates and falls within your minimum and maximum.</p>}
        </> : <>
        <AvailabilityPeriod period={{ start: checkIn, end: checkOut }} min={e ? undefined : today} de={de}
          startId="checkIn" endId="checkOut" startHint={hint("checkIn")} endHint={hint("checkOut")}
          onChange={({ start, end }) => { setCheckIn(start); setCheckOut(end); }} />
        {invalidDates && <RetroError title={de ? "Daten prüfen" : "Check your dates"}>
          {de ? "Der Auszug muss nach dem Einzug liegen." : "Move-out needs to be after move-in."}
        </RetroError>}
        {extraPeriods.map((period, index) => (
          <fieldset key={periodKeys[index] ?? String(index)} className="space-y-2 border-t border-line pt-3">
            <legend className="label">{de ? "Zeitraum" : "Period"} {index + 2}</legend>
            <AvailabilityPeriod period={period} de={de} min={e ? undefined : today}
              startId={`publishing-period-${index}-start`} endId={`publishing-period-${index}-end`}
              onChange={value => setExtraPeriods(periods => periods.map((item, i) => i === index ? value : item))} />
            <button type="button" className="v6-link action-text min-h-11" onClick={() => {
              setPeriodKeys(extraPeriods.map((_, i) => periodKeys[i] ?? String(i)).filter((_, i) => i !== index));
              setExtraPeriods(periods => periods.filter((_, i) => i !== index));
            }}>{de ? "Zeitraum entfernen" : "Remove period"}</button>
          </fieldset>
        ))}
        <SearchFilter checked={datesFlexible} onChange={setDatesFlexible} label={de ? "Flexibler Einzug" : "My move-in date is flexible"} />
        <button type="button" className="v6-link action-text min-h-11" disabled={!checkIn || !checkOut || invalidDates || extraPeriods.length >= 23}
          onClick={() => {
            setPeriodKeys([...extraPeriods.map((_, i) => periodKeys[i] ?? String(i)), crypto.randomUUID()]);
            setExtraPeriods(periods => [...periods, { start: "", end: "" }]);
          }}>{de ? "+ Weiteren Zeitraum hinzufügen" : "+ Add an alternative period"}</button>
        </>}
      </Section>

      </div>
      </div>
      <div data-publishing-step hidden={Boolean(choosingMethod || (wizard && wizard.step !== 0))} className="space-y-6">
      <Section title="What you need">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="roomType">{homeTypeCopy.en.label}</label>
            <RetroDropdown id="roomType" className="flex w-full" label={homeTypeCopy.en.label} value={roomType}
              onChange={value => setRoomType(value as RoomType)} options={[
                { value: "either", label: homeTypeCopy.en.options.either },
                { value: "whole_flat", label: homeTypeCopy.en.options.whole_flat },
                { value: "shared", label: homeTypeCopy.en.options.shared },
              ]} />
          </div>
          <div>
            <PeopleCounter label={de ? "Anzahl der Personen" : "Number of people"}
              value={guests} onChange={setGuests} de={de} />
          </div>
        </div>

        <div className="grid gap-2 sm:grid-cols-2">
          <SearchFilter checked={withPets} onChange={setWithPets} label="Coming with a pet" />
          {/* Only once a city in Germany is picked: Anmeldung is German. */}
          {place?.country === "DE" && (
            <SearchFilter checked={needsAnmeldung} onChange={setNeedsAnmeldung} label={de ? "Ich benötige eine Anmeldung" : "I need address registration"} />
          )}
          <SearchFilter checked={flintaOnly} onChange={setFlintaOnly} label="Only FLINTA housing" />
        </div>

        <SwapQuestion checked={offerSwap} onChange={setOfferSwap} de={de}>
        {ownPlaces.length > 0 ? (
          <div>
            <label className="label" htmlFor="swapListing">Which place</label>
            <RetroDropdown id="swapListing" className="flex w-full" label="Which place" value={String(swapListingId ?? "")}
              onChange={value => setSwapListingId(value ? Number(value) : null)} options={[
                ...(ownPlaces.length > 1 ? [{ value: "", label: "Pick one of your places" }] : []),
                ...ownPlaces.map(place => ({ value: String(place.id), label: `${place.title} · ${place.city}` })),
              ]} />
            <p className="mt-1.5 text-xs text-ink-faint">
              Its card in the results then says &ldquo;Swap possible&rdquo;. Nothing is agreed until you both say yes.
            </p>
          </div>
        ) : (
          <p className="text-sm text-ink-muted">
            You haven&apos;t shared a place yet.{" "}
            <Link href="/new" className="v6-link">Offer a home</Link> first, then come back to add it here.
          </p>
        )}
        </SwapQuestion>
      </Section>

      <Section title="Budget" hint="Optional. The most you'd pay.">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-[minmax(0,1fr)_auto_auto]">
          <input id="publishing-budget" suppressHydrationWarning type="number" min={0} step="0.01" className="field col-span-2 sm:col-span-1" value={budget}
                 inputMode="decimal" onChange={(e) => { setBudget(e.target.value); setReviewBudgetCurrency(false); }}
                 aria-label={`Maximum budget in ${currency}, optional`} />
          <RetroDropdown label="Budget currency" value={currency} options={availableCurrencies} onChange={value => {
            if (value === currency) return;
            if (budget.trim()) {
              setBudget("");
              setReviewBudgetCurrency(true);
            }
            setCurrency(value);
          }} />
          <RetroDropdown label="Budget period" value={budgetPeriod} onChange={value => setBudgetPeriod(value as Period)}
            options={[{ value: "night", label: "per night" }, { value: "week", label: "per week" },
              { value: "month", label: "per month" }, ...(!openEnded ? [{ value: "total", label: "total stay" }] : [])]} />
        </div>
        {reviewBudgetCurrency && <p role="status" className="mt-2 text-sm text-ink-muted">Enter your maximum budget again in {currency}.</p>}
      </Section>

      <details>
        <AccordionSummary count={preferredAmenities.length}>What would be nice to have?</AccordionSummary>
        <div className="mt-2 grid grid-cols-2 gap-2">
          {retainedHomeFeatures.map(key => <SearchFilter key={key} label={amenityLabels[key]} checked={preferredAmenities.includes(key)}
            onChange={checked => setPreferredAmenities(values => checked ? [...values, key] : values.filter(value => value !== key))} />)}
        </div>
      </details>

      <Section title="About your stay"
               hint="Optional. Give your search a title and tell members what brings you here or what would make a home work for you. Your profile already introduces you.">
        <div data-validation-anchor>
          <label className="label" htmlFor="search-title">Title</label>
          <input suppressHydrationWarning id="search-title" className="field" value={title} onChange={(e) => setTitle(e.target.value)}
                 aria-invalid={titleTooLong} aria-describedby={titleTooLong ? "search-title-hint search-title-error" : "search-title-hint"}
                 placeholder="Illustrator looking for a quiet summer nest" />
          <p className="mt-1.5 flex justify-between gap-3 text-xs text-ink-muted">
            <span id="search-title-hint">If you leave it empty, we’ll write “{searchCardTitle(roomType, place?.name ?? "your city", "en")}”.</span>
            <span className="shrink-0 tabular-nums">{offerTitleLength(title)} / {SEARCH_TITLE_LIMIT}</span>
          </p>
          {titleTooLong && <p id="search-title-error" className="mt-1 text-sm text-petrol">{SEARCH_TITLE_TOO_LONG}</p>}
        </div>
        <div>
          <label className="label" htmlFor="note">In your own words</label>
          <textarea suppressHydrationWarning id="note" className="field min-h-28" value={note} maxLength={REQUEST_NOTE_MAX}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="Coming for a three-month job at a studio in Kreuzberg, quiet, out most days…" />
          <p className="mt-1.5 text-xs text-ink-faint text-right tabular-nums">{note.length}/{REQUEST_NOTE_MAX}</p>
        </div>
      </Section>

      {searchAlerts && <Section title="Search alerts">
        <div>{searchAlerts.membership
          ? <SearchAlertFields id="search-alert" options={searchAlerts} value={alert} onStatus={setAlertStatus} onChange={setAlert} />
          : <SearchAlertInvitation paused={alert.mode !== "off"} onStatus={setAlertStatus} />}</div>
      </Section>}

      </div>

      </div>

      <div ref={errorBox} className="scroll-mb-3">{error && (
        <RetroError className="mt-6" title={overLimit ? "You already have two searches online." : needsPublishingAccess ? "Publishing access needed" : undefined}>
          {overLimit ? <PostLimitHelp kind="search" onManagePosts={overLimit.onManagePosts} /> : <p>{error}</p>}
          {error === TOO_MANY_SEARCHES && !overLimit && <MyPostsLink className="v6-link action-text mt-2 inline-flex min-h-11 items-center">Manage my posts</MyPostsLink>}
          {needsPublishingAccess && (
            <>
              {wizard ? (
                <Link href="/membership" className="v6-link action-text mt-2 inline-flex min-h-11 items-center">{de ? "Jahresmitgliedschaft ansehen und zum Entwurf zurückkehren" : "View annual membership and return to your draft"}</Link>
              ) : (
                <>
                  <p className="mt-2">Keep this form open to keep your entries.</p>
                  <a href="/membership" target="_blank" rel="noopener" className="v6-link action-text mt-2 inline-flex min-h-11 items-center">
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

      {e && <div className="mt-5 space-y-3">{publicSharingOption}</div>}
      {e ? (
        <EditPostActions formId={formId} cancelHref={withMyPostsOrigin("/my-posts", fromMyPosts)} saving={saving} disabled={saving || invalidDates} />
      ) : <div hidden={Boolean(wizard)} className={wizard ? "" : "btn-row mt-8"}>
        {preview ? (
          <button type="button" onClick={() => showStep(false)} className="btn btn-secondary">Back to editing</button>
        ) : (
          <Link href="/" className="btn btn-secondary">Cancel</Link>
        )}
        <button type="submit" disabled={saving || invalidDates} className="btn btn-primary">
          {saving ? "Posting…" : preview ? "Publish your search" : "Preview"}
        </button>
      </div>}
    </form>
  );
}
