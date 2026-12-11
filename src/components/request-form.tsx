"use client";

import { scrollPageToTop } from "@/lib/app-scroll";
import { requestPeriods } from "@/lib/request-periods";
import { TOO_MANY_SEARCHES } from "@/lib/request-rules";
import { orderDateInputs } from "@/lib/dates";
import { explorePublishingCopy } from "@/lib/explore-copy";

import { publishingStep, type PublishingSteps } from "@/lib/publishing-steps";

import { StayDateCalendar } from "./date-range-calendar";
import { RetroError } from "@/components/v6/retro-error";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { clearPublishingDraft, readPublishingDraft, savePublishingDraft } from "@/lib/membership-draft";
import { useRouter } from "next/navigation";
import { toDayNumber, fromDayNumber } from "@/lib/dates";
import { boxAround } from "@/lib/geo";
import type { HousingRequest } from "@/lib/requests";
import { REQUEST_NOTE_MAX } from "@/lib/request-rules";
import { areasFor } from "@/lib/areas";
import { currencyFor, currencySymbol } from "@/lib/currency";
import type { PlaceSuggestion } from "@/lib/geo";
import type { PostPrefill } from "@/lib/post-prefill";
import { AIPublishingInput, type ClarificationItem } from "./ai-publishing-input";
import type { SearchListingDraft } from "@/lib/listing-draft";
import { PlaceInput } from "./place-input";
import { formatRange } from "@/lib/dates";
import { StepBar, PreviewRow, PreviewNote } from "./v6/post-steps";

type RoomType = "whole_flat" | "shared" | "either";
type Period = "night" | "week" | "month";

/** One of the member's own published places, for offering a swap (local draft). */
export interface OwnPlace { id: number; title: string; city: string }

/** Posting a request, or editing one when `existing` is given. */
export function RequestForm({ existing, aiEnabled = false, ownPlaces = [], prefill, wizard, onAdvance }: {
  existing?: HousingRequest; aiEnabled?: boolean; ownPlaces?: OwnPlace[];
  /** A search carried over from the results, for a new post. */
  prefill?: PostPrefill;
  wizard?: PublishingSteps;
  onAdvance?: () => void;
}) {
  const router = useRouter();
  const today = useMemo(() => new Date().toISOString().slice(0, 10), []);
  const e = existing;
  const p = existing ? undefined : prefill;

  const existingRanges = e ? requestPeriods(e) : [];
  const [checkIn, setCheckIn] = useState(existingRanges[0] ? fromDayNumber(existingRanges[0].startDay) : p?.from != null ? fromDayNumber(p.from) : "");
  const [checkOut, setCheckOut] = useState(existingRanges[0] ? fromDayNumber(existingRanges[0].endDay) : p?.until != null ? fromDayNumber(p.until) : "");

  function editDates(start: string, end: string) {
    const [first, last] = orderDateInputs(start, end);
    setCheckIn(first);
    setCheckOut(last);
  }

  const [datesFlexible, setDatesFlexible] = useState(e?.datesFlexible ?? false);
  const [place, setPlace] = useState<PlaceSuggestion | null>(e ? {
    name: e.city, label: e.city, country: e.country, lat: e.cityLat, lng: e.cityLng,
    bbox: boxAround(e.cityLat, e.cityLng),
  } : p?.city && p.country && p.near ? {
    name: p.city, label: p.place ?? p.city, country: p.country, lat: p.near.lat, lng: p.near.lng,
    bbox: boxAround(p.near.lat, p.near.lng),
  } : null);
  const [areas, setAreas] = useState<string[]>(e?.areas ?? []);
  const [note, setNote] = useState(e?.note ?? "");
  const [roomType, setRoomType] = useState<RoomType>(e?.roomType ?? p?.roomType ?? "either");
  const [guests, setGuests] = useState(String(e?.guests ?? p?.guests ?? 1));
  const [withChildren, setWithChildren] = useState(e?.withChildren ?? false);
  const [withPets, setWithPets] = useState(e?.withPets ?? false);
  const [budget, setBudget] = useState(e?.maxBudgetCents != null ? String(e.maxBudgetCents / 100) : p?.price ? String(p.price.amount) : "");
  const [budgetPeriod, setBudgetPeriod] = useState<Period>(e?.budgetPeriod ?? p?.price?.period ?? "month");
  const [needsAnmeldung, setNeedsAnmeldung] = useState(e?.needsAnmeldung ?? false);
  const [flintaOnly, setFlintaOnly] = useState(e?.flintaOnly ?? false);
  // LOCAL DRAFT: offer one of your own places as a swap.
  const [offerSwap, setOfferSwap] = useState(e?.swapListingId != null);
  const [swapListingId, setSwapListingId] = useState<number | null>(
    e?.swapListingId ?? (ownPlaces.length === 1 ? ownPlaces[0].id : null));
  const swapPlace = offerSwap ? ownPlaces.find((p) => p.id === swapListingId) ?? null : null;

  const [suggestedCity, setSuggestedCity] = useState("");
  const [suggestedAreas, setSuggestedAreas] = useState<string[]>([]);

  function applyDraft(draft: SearchListingDraft) {
    if (draft.city) {
      setPlace(null);
      setSuggestedCity(draft.city);
      setSuggestedAreas(draft.areas);
    }
    if (draft.description) setNote(draft.description.slice(0, REQUEST_NOTE_MAX));
    const [first, ...others] = draft.periods;
    if (first) editDates(first.start, first.end);
    if (draft.datesFlexible !== null) setDatesFlexible(draft.datesFlexible);
    if (draft.roomType) setRoomType(draft.roomType);
    if (draft.guests !== null) setGuests(String(draft.guests));
    if (draft.budget !== null && draft.budgetPeriod) {
      setBudget(String(draft.budget));
      setBudgetPeriod(draft.budgetPeriod);
    }
    if (draft.needsAnmeldung !== null) setNeedsAnmeldung(draft.needsAnmeldung);
    if (draft.withPets !== null) setWithPets(draft.withPets);
    if (draft.withChildren != null) setWithChildren(draft.withChildren);
    if (draft.flintaOnly != null) setFlintaOnly(draft.flintaOnly);
    if (first) setExtraPeriods(others);
  }

  const [extraPeriods, setExtraPeriods] = useState<SearchListingDraft["periods"]>(
    existingRanges.slice(1).map(({ startDay, endDay }) => ({ start: fromDayNumber(startDay), end: fromDayNumber(endDay) })),
  );

  function editExtraPeriod(index: number, start: string, end: string) {
    const [first, last] = orderDateInputs(start, end);
    setExtraPeriods(periods => periods.map((period, i) => i === index ? { start: first, end: last } : period));
  }

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [needsPublishingAccess, setNeedsPublishingAccess] = useState(false);
  // New searches: details (stage 2), then a preview (stage 3) before posting.
  const flow = !e;
  const [pagePreview, setPreview] = useState(false);
  const preview = wizard ? wizard.step === 2 : pagePreview;
  const showStep = (next: boolean) => { setPreview(next); scrollPageToTop(); };

  const nights =
    checkIn && checkOut
      ? (() => {
          try { return toDayNumber(checkOut) - toDayNumber(checkIn); } catch { return 0; }
        })()
      : 0;
  const invalidDates = Boolean(checkIn && checkOut && nights < 1);

  const cityAreas = place ? areasFor(place.name, place.country) : [];
  // The budget is in the currency of the city searched.
  const currency = currencyFor(place?.country);
  const symbol = currencySymbol(currency);

  function toggleArea(area: string) {
    setAreas((a) => (a.includes(area) ? a.filter((x) => x !== area) : [...a, area]));
  }

  useEffect(() => {
    const draft = readPublishingDraft();
    if (!draft || draft.path !== (wizard?.draftPath ?? location.pathname + location.search)) return;
    const { values } = draft;
    if ("extraPeriods" in values) setExtraPeriods(values.extraPeriods as typeof extraPeriods);
    if ("checkIn" in values) setCheckIn(values.checkIn as typeof checkIn);
    if ("checkOut" in values) setCheckOut(values.checkOut as typeof checkOut);
    if ("datesFlexible" in values) setDatesFlexible(values.datesFlexible as typeof datesFlexible);
    if ("place" in values) setPlace(values.place as typeof place);
    if ("areas" in values) setAreas(values.areas as typeof areas);
    if ("note" in values) setNote(values.note as typeof note);
    if ("roomType" in values) setRoomType(values.roomType as typeof roomType);
    if ("guests" in values) setGuests(values.guests as typeof guests);
    if ("withChildren" in values) setWithChildren(values.withChildren as typeof withChildren);
    if ("withPets" in values) setWithPets(values.withPets as typeof withPets);
    if ("budget" in values) setBudget(values.budget as typeof budget);
    if ("budgetPeriod" in values) setBudgetPeriod(values.budgetPeriod as typeof budgetPeriod);
    if ("needsAnmeldung" in values) setNeedsAnmeldung(values.needsAnmeldung as typeof needsAnmeldung);
    if ("flintaOnly" in values) setFlintaOnly(values.flintaOnly as typeof flintaOnly);
    if ("offerSwap" in values) setOfferSwap(values.offerSwap as typeof offerSwap);
    if ("swapListingId" in values) setSwapListingId(values.swapListingId as typeof swapListingId);
  }, []);

  async function submit(ev: React.FormEvent<HTMLFormElement>) {
    ev.preventDefault();
    setError(null);
    setNeedsPublishingAccess(false);
    if (wizard && !preview && !publishingStep(ev)) return;
    if (!place) {
      setError("Pick the city from the suggestions.");
      return;
    }
    if (!checkIn || !checkOut || invalidDates) {
      setError("Pick a move-in date and a move-out date after it.");
      return;
    }

    if (extraPeriods.some(({ start, end }) => !start || !end || start >= end)) {
      setError("Enter a move-in and later move-out date for every period.");
      return;
    }
    if (wizard?.step === 0) { onAdvance?.(); return; }

    if (offerSwap && !swapPlace) {
      setError("Pick which of your places you'd offer as a swap, or untick the swap.");
      return;
    }

    if (flow && !preview) { if (wizard) onAdvance?.(); else showStep(true); return; }

    setSaving(true);
    wizard?.setBusy(true);
    try {
      const response = await fetch(e ? `/api/requests/${e.id}` : "/api/requests", {
        method: e ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          city: place.name, country: place.country, cityLat: place.lat, cityLng: place.lng,
          checkIn, checkOut, requestedPeriods: [{ start: checkIn, end: checkOut }, ...extraPeriods], datesFlexible, areas, note: note.trim() || null, roomType,
          guests: Number(guests), withChildren, withPets,
          maxBudgetCents: budget ? Math.round(Number(budget) * 100) : null,
          budgetPeriod, needsAnmeldung: needsAnmeldung && place.country === "DE", flintaOnly,
          swapListingId: swapPlace?.id ?? null,
        }),
      });

      const body = (await response.json()) as { error?: string; id?: number; needsPublishingMembership?: boolean };
      if (!response.ok) {
        setNeedsPublishingAccess(body.needsPublishingMembership === true);
        if (body.needsPublishingMembership) savePublishingDraft({ checkIn, checkOut, extraPeriods, datesFlexible, place, areas, note, roomType, guests, withChildren, withPets, budget, budgetPeriod, needsAnmeldung, flintaOnly, offerSwap, swapListingId }, wizard?.draftPath);
        setError(body.error ?? "Couldn't save that.");
        setSaving(false);
        return;
      }
      if (readPublishingDraft()?.path === (wizard?.draftPath ?? location.pathname + location.search)) clearPublishingDraft();
      if (wizard) {
        if (typeof body.id !== "number") throw new Error("Missing published post ID");
        wizard.onPublished(body.id);
        return;
      }
      router.push(e ? `/requests/${body.id}` : `/explore?mine=${body.id}&posted=${body.id}`);
    } catch {
      setError("Couldn’t save your post. Please try again.");
    } finally {
      setSaving(false);
      wizard?.setBusy(false);
    }
  }

  const roomLabel = { either: "A room or a whole flat", whole_flat: "Only a whole flat", shared: "Only a room in a shared flat" }[roomType];

  return (
    <form id={wizard?.formId} noValidate={Boolean(wizard)} onSubmit={submit} suppressHydrationWarning>
      {flow && (preview ? (
        <>
          {!wizard && <StepBar step={3} back={() => showStep(false)} />}
          <h1 className="v6-h1">Ready to post?</h1>
          <p className="mt-2 text-[0.9375rem] text-ink-muted">
            Visitors see the city, dates, guests, place type and budget. Approved members can also see your name, profile photo, preferred areas and personal note. Selected search details are shared
            in the community&apos;s Telegram group without your name.
          </p>
          <dl className="mt-5 border-t border-[#E8E1D6]">
            <PreviewRow label="Where">
              {place?.name ?? "Not set"}{areas.length > 0 && <span className="block text-xs font-normal text-ink-muted">{areas.join(", ")}</span>}
            </PreviewRow>
            <PreviewRow label="When">
              {checkIn && checkOut && !invalidDates ? formatRange(toDayNumber(checkIn), toDayNumber(checkOut)) : "Not set"}
              {extraPeriods.map(({ start, end }, index) => <span className="block" key={index}>{formatRange(toDayNumber(start), toDayNumber(end))}</span>)}
              {datesFlexible && <span className="block text-xs font-normal text-ink-muted">Dates flexible</span>}
            </PreviewRow>
            <PreviewRow label="Type">{roomLabel}</PreviewRow>
            <PreviewRow label="People">
              {guests}{withChildren ? ", with children" : ""}{withPets ? ", with a pet" : ""}
            </PreviewRow>
            <PreviewRow label="Budget">{budget ? `${symbol}${budget} / ${budgetPeriod}` : "Any"}</PreviewRow>
            <PreviewRow label="Swap">
              {swapPlace ? (
                <>Your place: {swapPlace.title}<span className="block text-xs font-normal text-ink-muted">{swapPlace.city}</span></>
              ) : "No swap"}
            </PreviewRow>
            <PreviewRow label="Also">
              {[needsAnmeldung && place?.country === "DE" && "Needs Anmeldung", flintaOnly && "FLINTA housing only"]
                .filter(Boolean).join(" · ") || "Nothing else"}
            </PreviewRow>
          </dl>
          {note.trim() && <p className="mt-5 whitespace-pre-wrap text-[0.9375rem] leading-relaxed text-ink-soft">{note}</p>}
          {wizard?.onEditStep && <div className="mt-4 flex flex-wrap gap-2">
            <button type="button" className="btn btn-secondary" onClick={() => wizard.onEditStep?.(0)}>Edit basics</button>
            <button type="button" className="btn btn-secondary" onClick={() => wizard.onEditStep?.(1)}>Edit details</button>
          </div>}
          <PreviewNote />
        </>
      ) : !wizard && (
        <>
          <StepBar step={2} back="/post" />
          <h1 className="v6-h1">Tell us what you need.</h1>
          <p className="mt-2 text-[0.9375rem] text-ink-muted">
            We&apos;ll show you the places that fit right away. Visitors can see the basics of published searches.
          </p>
        </>
      ))}

      <div hidden={preview} className={flow && !wizard ? "mt-8 space-y-8" : "space-y-8"}>
      <div data-publishing-step hidden={Boolean(wizard && wizard.step !== 0)} className="space-y-8">
      {aiEnabled && !existing && <AIPublishingInput<SearchListingDraft> kind="search" descriptionLimit={REQUEST_NOTE_MAX} onDraft={applyDraft}
        onClarify={wizard?.onEditStep ? ({ step, target }) => wizard.onEditStep?.(step, target) : undefined}
        missing={([
          (!checkIn || !checkOut || invalidDates) && { label: "Confirm your move-in and move-out dates.", target: "checkIn", step: 0 },
          !place && { label: "Confirm the city using the location suggestions.", target: "place", step: 0 },
        ] satisfies (false | ClarificationItem)[]).filter((item) => item !== false)} />}
      <Section title="When" hint="Add each period you need separately.">
        {existing && <p className="text-sm text-ink-muted">Changing dates needs publishing access after launch.</p>}
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="checkIn">Move in</label>
            <input suppressHydrationWarning id="checkIn" type="date" max="9999-12-31" required min={e ? undefined : today} className="field"
                   value={checkIn} onBlur={(event) => editDates(event.currentTarget.value, checkOut)} onInput={(e) => setCheckIn(e.currentTarget.value)} />
          </div>
          <div>
            <label className="label" htmlFor="checkOut">Move out</label>
            <input suppressHydrationWarning id="checkOut" type="date" max="9999-12-31" required min={e ? undefined : today} className="field"
                   value={checkOut} onBlur={(event) => editDates(checkIn, event.currentTarget.value)} onInput={(e) => setCheckOut(e.currentTarget.value)} />
          </div>
        </div>
        {(
          <StayDateCalendar today={today} checkIn={checkIn} checkOut={checkOut}
                            onSelect={(start, end) => { setCheckIn(start); setCheckOut(end); }} />
        )}
        {invalidDates ? (
          <RetroError title="Check your dates">Move-out needs to be after move-in.</RetroError>
        ) : (
          <p className="min-h-4 text-xs text-ink-faint">
            {nights > 0 && <>{nights} {nights === 1 ? "night" : "nights"}</>}
          </p>
        )}
        {extraPeriods.map(({ start, end }, index) => (
          <fieldset key={index} className="space-y-2 border-t border-line pt-3">
            <legend className="label">Period {index + 2}</legend>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="min-w-0">
                <span className="label">Move in</span>
                <input type="date" className="field" max="9999-12-31" min={e ? undefined : today} required value={start}
                  onInput={event => {
                    const value = event.currentTarget.value;
                    setExtraPeriods(periods => periods.map((period, i) => i === index ? { ...period, start: value } : period));
                  }}
                  onBlur={event => editExtraPeriod(index, event.currentTarget.value, end)} />
              </label>
              <label className="min-w-0">
                <span className="label">Move out</span>
                <input type="date" className="field" max="9999-12-31" min={e ? undefined : today} required value={end}
                  onInput={event => {
                    const value = event.currentTarget.value;
                    setExtraPeriods(periods => periods.map((period, i) => i === index ? { ...period, end: value } : period));
                  }}
                  onBlur={event => editExtraPeriod(index, start, event.currentTarget.value)} />
              </label>
            </div>
            <StayDateCalendar today={today} checkIn={start} checkOut={end}
              onSelect={(first, last) => editExtraPeriod(index, first, last)} />
            <button type="button" className="v6-link min-h-11" onClick={() => setExtraPeriods(periods => periods.filter((_, i) => i !== index))}>Remove period</button>
          </fieldset>
        ))}
        <button type="button" className="btn btn-secondary" disabled={!checkIn || !checkOut || invalidDates || extraPeriods.length >= 23}
          onClick={() => setExtraPeriods(periods => [...periods, { start: "", end: "" }])}>+ Add another period</button>
        <Check checked={datesFlexible} onChange={setDatesFlexible}
               label="My dates are flexible"
               hint="Hosts see this, so they know it's worth offering slightly different dates." />
      </Section>

      <Section title="Where">
        {suggestedCity && !place && <p className="text-sm text-ink-muted">Confirm the city using the location suggestions.</p>}
        <label className="sr-only" htmlFor="place">City</label>
        <PlaceInput key={suggestedCity} placeholder="Enter a city..." id="place" place={place} initialText={suggestedCity} required
          onChange={(selected) => {
            setPlace(selected);
            const matches = selected?.name.localeCompare(suggestedCity, undefined, { sensitivity: "base" }) === 0;
            setAreas(selected && matches ? areasFor(selected.name, selected.country).filter(area =>
              suggestedAreas.some(value => value.localeCompare(area, undefined, { sensitivity: "base" }) === 0)) : []);
            if (selected) setSuggestedAreas([]);
          }} />
        {place && cityAreas.length > 0 && (
          <>
          <p className="text-xs text-ink-faint">
            Pick any neighbourhoods you&apos;d prefer, or none for anywhere in {place.name}.
          </p>
          <div className="flex flex-wrap gap-2">
          {cityAreas.map((area) => {
            const on = areas.includes(area);
            return (
              <button key={area} type="button" onClick={() => toggleArea(area)}
                      aria-pressed={on}
                      className={`min-h-11 rounded-[3px] border px-3.5 text-sm transition-colors
                        ${on ? "bg-petrol text-background border-petrol"
                             : "bg-transparent text-ink border-[#C9C4B8] hover:border-ink-muted"}`}>
                {area}
              </button>
            );
          })}
          </div>
          </>
        )}
      </Section>

      </div>
      <div data-publishing-step hidden={Boolean(wizard && wizard.step !== 1)} className="space-y-8">
      <Section title="What you need">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="roomType">Type of place</label>
            <select suppressHydrationWarning id="roomType" className="field" value={roomType}
                    onChange={(e) => setRoomType(e.target.value as RoomType)}>
              <option value="either">A room or a whole flat</option>
              <option value="whole_flat">Only a whole flat</option>
              <option value="shared">Only a room in a shared flat</option>
            </select>
          </div>
          <div>
            <label className="label" htmlFor="guests">People</label>
            <input suppressHydrationWarning id="guests" type="number" min={1} max={20} required className="field"
                   value={guests} onChange={(e) => setGuests(e.target.value)} />
          </div>
        </div>

        <div className="space-y-3">
          <Check checked={withChildren} onChange={setWithChildren} label="Coming with children" />
          <Check checked={withPets} onChange={setWithPets} label="Coming with a pet" />
          {/* Only once a city in Germany is picked: Anmeldung is German. */}
          {place?.country === "DE" && (
            <Check checked={needsAnmeldung} onChange={setNeedsAnmeldung} label="I need Anmeldung" />
          )}
          <Check checked={flintaOnly} onChange={setFlintaOnly} label="Only FLINTA housing" />
        </div>
      </Section>

      <Section title="Budget" hint={place ? `Optional. The most you'd pay, in ${currency}.` : "Optional. The most you'd pay, in the local currency."}>
        <div className="flex items-center gap-2">
          <div className="relative flex-1 sm:max-w-40">
            <input suppressHydrationWarning type="number" min={0} step="1" className="field pr-12" value={budget}
                   placeholder="Any" onChange={(e) => setBudget(e.target.value)}
                   aria-label={`Maximum budget in ${currency}`} />
            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-sm text-ink-faint">{symbol}</span>
          </div>
          <select suppressHydrationWarning className="field w-auto" value={budgetPeriod} aria-label="Budget period"
                  onChange={(e) => setBudgetPeriod(e.target.value as Period)}>
            <option value="night">per night</option>
            <option value="week">per week</option>
            <option value="month">per month</option>
          </select>
        </div>
      </Section>

      <Section title="Swap" hint="Optional. Offer your home for a swap in the city or area you picked above. Approved members can see your preferred dates.">
        <Check checked={offerSwap} onChange={setOfferSwap} label="I’m open to a home swap" />
        {offerSwap && (ownPlaces.length > 0 ? (
          <div>
            <label className="label" htmlFor="swapListing">Which place</label>
            <select suppressHydrationWarning id="swapListing" className="field" value={swapListingId ?? ""}
                    onChange={(ev) => setSwapListingId(ev.target.value ? Number(ev.target.value) : null)}>
              {ownPlaces.length > 1 && <option value="">Pick one of your places</option>}
              {ownPlaces.map((p) => <option key={p.id} value={p.id}>{p.title} · {p.city}</option>)}
            </select>
            <p className="mt-1.5 text-xs text-ink-faint">
              Its card in the results then says &ldquo;Swap possible&rdquo;. Nothing is agreed until you both say yes.
            </p>
          </div>
        ) : (
          <p className="text-sm text-ink-muted">
            You haven&apos;t shared a place yet.{" "}
            <Link href="/new" className="v6-link">Offer a home</Link> first, then come back to add it here.
          </p>
        ))}
      </Section>

      <Section title="About your stay"
               hint="Optional. Why you're coming, what you'll be doing, anything a host should know. Your profile already says who you are.">
        <div>
          <textarea suppressHydrationWarning id="note" className="field min-h-28" value={note} maxLength={REQUEST_NOTE_MAX}
                    aria-label="About your stay" onChange={(e) => setNote(e.target.value)}
                    placeholder="Coming for a three-month job at a studio in Kreuzberg, quiet, out most days…" />
          <p className="mt-1.5 text-xs text-ink-faint text-right tabular-nums">{note.length}/{REQUEST_NOTE_MAX}</p>
        </div>
      </Section>

      </div>

      </div>

      {error && (
        <RetroError className="mt-6" title={error === TOO_MANY_SEARCHES ? "You already have two active home searches." : needsPublishingAccess ? "Publishing access needed" : undefined}>
          <p>{error}</p>
          {error === TOO_MANY_SEARCHES && <a className="v6-link mt-2 inline-flex min-h-11 items-center" href="/my-listings">Manage my posts</a>}
          {needsPublishingAccess && (
            <>
              {wizard ? (
                <Link href="/membership" className="v6-link mt-2 inline-flex min-h-11 items-center">View membership and return to your draft</Link>
              ) : (
                <>
                  <p className="mt-2">Keep this form open to keep your entries.</p>
                  <a href="/membership" target="_blank" rel="noopener" className="v6-link mt-2 inline-flex min-h-11 items-center">
                    View membership (opens in a new tab)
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
          <Link href={e ? "/my-listings" : "/"} className="btn btn-secondary">Cancel</Link>
        )}
        <button type="submit" disabled={saving || invalidDates} className="btn btn-primary">
          {saving ? "Posting…" : e ? "Save changes" : preview ? explorePublishingCopy.en.search : "Preview"}
        </button>
      </div>
    </form>
  );
}

function Check({ checked, onChange, label, hint }:
  { checked: boolean; onChange: (v: boolean) => void; label: string; hint?: string }) {
  return (
    <label className="flex items-start gap-2.5 cursor-pointer">
      <input suppressHydrationWarning type="checkbox" className="mt-0.5" checked={checked}
             onChange={(e) => onChange(e.target.checked)} />
      <span className="text-sm">
        <span className="font-medium">{label}</span>
        {hint && <span className="block text-ink-soft text-xs mt-0.5">{hint}</span>}
      </span>
    </label>
  );
}

function Section({ title, hint, children }:
  { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section className="space-y-4 border-t border-[#E8E1D6] pt-6">
      <div>
        <h2 className="v6-h2 !text-[1.375rem]">{title}</h2>
        {hint && <p className="text-sm text-ink-muted mt-1">{hint}</p>}
      </div>
      {children}
    </section>
  );
}
