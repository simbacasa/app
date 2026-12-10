"use client";

import { publishingStep, type PublishingSteps } from "@/lib/publishing-steps";

import type { PostPrefill } from "@/lib/post-prefill";
import { RetroError } from "@/components/v6/retro-error";
import Link from "next/link";
import { useEffect, useState } from "react";
import { clearPublishingDraft, readPublishingDraft, savePublishingDraft } from "@/lib/membership-draft";
import { useRouter } from "next/navigation";
import { AvailabilityEditor } from "./availability-editor";
import { daysToBlocks, blocksToDays } from "@/lib/availability";
import { PhotoUploader } from "./photo-uploader";
import { AddressInput } from "./address-input";
import { hasAnmeldung } from "@/lib/areas";
import { currencyFor, currencySymbol } from "@/lib/currency";
import { fromDayNumber, toDayNumber } from "@/lib/dates";
import type { ListingDraft } from "@/lib/listing-draft";
import type { FullListing } from "@/lib/listings";
import { FAIR_RENT_PLEDGE, stayLengthLabel } from "@/lib/listing-rules";
import { formatRange } from "@/lib/dates";
import { photoUrl } from "@/lib/photos";
import { StepBar, PreviewRow, PreviewNote } from "./v6/post-steps";

export function ListingForm({ existing, aiEnabled = false, prefill, wizard, onAdvance }: {
  existing?: FullListing; aiEnabled?: boolean;
  /** Share a home's quick start, for a new post. */
  prefill?: PostPrefill;
  wizard?: PublishingSteps;
  onAdvance?: () => void;
}) {
  const start = existing ? undefined : prefill;
  const startPrice = (period: "night" | "week" | "month") =>
    start?.price?.period === period ? String(start.price.amount) : "";
  const router = useRouter();

  const [title, setTitle] = useState(existing?.title ?? "");
  const [description, setDescription] = useState(existing?.description ?? "");
  const [summary, setSummary] = useState(existing?.summary ?? "");
  const [offerSwap, setOfferSwap] = useState(Boolean(existing?.swapDestination));
  const [swapDestination, setSwapDestination] = useState(existing?.swapDestination ?? "");
  // The pop-up only knows the city: the street still has to be picked.
  const [address, setAddress] = useState(existing?.address ?? start?.place ?? "");
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(
    existing ? { lat: existing.lat, lng: existing.lng } : null,
  );
  const euros = (cents: number | null) => (cents === null ? "" : String(cents / 100));
  const [priceNight, setPriceNight] = useState(existing ? euros(existing.priceNightCents) : startPrice("night"));
  const [priceWeek, setPriceWeek] = useState(existing ? euros(existing.priceWeekCents) : startPrice("week"));
  const [priceMonth, setPriceMonth] = useState(existing ? euros(existing.priceMonthCents) : startPrice("month"));
  const [roomType, setRoomType] = useState(existing?.roomType ?? start?.roomType ?? "whole_flat");
  const [flatmateCount, setFlatmateCount] = useState(
    existing?.flatmateCount != null ? String(existing.flatmateCount) : "1");
  const [maxGuests, setMaxGuests] = useState(String(existing?.maxGuests ?? start?.guests ?? 2));
  const [flintaOnly, setFlintaOnly] = useState(existing?.flintaOnly ?? false);
  const [anmeldung, setAnmeldung] = useState(existing?.anmeldung ?? false);
  // Null until an address is picked: Anmeldung is only offered in Germany.
  const [country, setCountry] = useState<string | null>(existing?.country ?? start?.country ?? null);
  // Prices are in the currency of the place's country; euros until one is picked.
  const currency = currencyFor(country);
  const symbol = currencySymbol(currency);
  const currencyName = symbol === currency ? currency : `${currency} (${symbol})`;
  const [petsAllowed, setPetsAllowed] = useState(existing?.petsAllowed ?? false);
  const [deposit, setDeposit] = useState(existing ? String(existing.depositCents / 100) : "0");
  const [minNights, setMinNights] = useState(existing?.minNights ? String(existing.minNights) : "");
  const [maxNights, setMaxNights] = useState(existing?.maxNights ? String(existing.maxNights) : "");
  const [photoKeys, setPhotoKeys] = useState<string[]>(existing?.photoKeys ?? []);
  const [pledged, setPledged] = useState(existing?.fairRentPledged ?? false);

  const [availableDays, setAvailableDays] = useState<number[]>(
    existing ? blocksToDays(existing.blocks)
      : start?.from != null && start.until != null ? blocksToDays([{ startDay: start.from, endDay: start.until }]) : [],
  );

  /** Fill the form from a draft Create with AI made of an old post. */
  function applyDraft(d: ListingDraft) {
    const eur = (n: number | null) => (n === null ? "" : String(Math.round(n)));
    if (d.title) setTitle(d.title.slice(0, 120));
    if (d.description) setDescription(d.description.slice(0, 4000));
    if (d.address) { setAddress(d.address); setCoords(null); }
    setPriceNight(eur(d.priceNightEuros));
    setPriceWeek(eur(d.priceWeekEuros));
    setPriceMonth(eur(d.priceMonthEuros));
    if (d.depositEuros !== null) setDeposit(eur(d.depositEuros));
    if (d.roomType) setRoomType(d.roomType);
    if (d.flatmateCount !== null) setFlatmateCount(String(d.flatmateCount));
    if (d.maxGuests !== null) setMaxGuests(String(d.maxGuests));
    setFlintaOnly(d.flintaOnly);
    setAnmeldung(d.anmeldung);
    setPetsAllowed(d.petsAllowed);
    setMinNights(d.minNights ? String(d.minNights) : "");
    setMaxNights(d.maxNights ? String(d.maxNights) : "");
    if (d.periods.length > 0) {
      setAvailableDays(blocksToDays(
        d.periods.map((p) => ({ startDay: toDayNumber(p.start), endDay: toDayNumber(p.end) })),
      ));
    }
  }

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [needsPublishingAccess, setNeedsPublishingAccess] = useState(false);
  // New posts: details (stage 2), then a preview (stage 3) before publishing.
  // The fields stay mounted while previewing, so Back keeps everything.
  const flow = !existing;
  const [pagePreview, setPreview] = useState(false);
  const preview = wizard ? wizard.step === 2 : pagePreview;
  const showStep = (next: boolean) => { setPreview(next); window.scrollTo({ top: 0 }); };

  useEffect(() => {
    const draft = readPublishingDraft();
    if (!draft || draft.path !== (wizard?.draftPath ?? location.pathname + location.search)) return;
    const { values } = draft;
    if ("title" in values) setTitle(values.title as typeof title);
    if ("description" in values) setDescription(values.description as typeof description);
    if ("summary" in values) setSummary(values.summary as typeof summary);
    if ("offerSwap" in values) setOfferSwap(values.offerSwap as typeof offerSwap);
    if ("swapDestination" in values) setSwapDestination(values.swapDestination as typeof swapDestination);
    if ("address" in values) setAddress(values.address as typeof address);
    if ("coords" in values) setCoords(values.coords as typeof coords);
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
    if ("deposit" in values) setDeposit(values.deposit as typeof deposit);
    if ("minNights" in values) setMinNights(values.minNights as typeof minNights);
    if ("maxNights" in values) setMaxNights(values.maxNights as typeof maxNights);
    if ("photoKeys" in values) setPhotoKeys(values.photoKeys as typeof photoKeys);
    if ("pledged" in values) setPledged(values.pledged as typeof pledged);
    if ("availableDays" in values) setAvailableDays(values.availableDays as typeof availableDays);
  }, []);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setNeedsPublishingAccess(false);
    if (wizard && !preview && !publishingStep(e)) return;

    if (wizard?.step === 0) {
      if (!coords) { setError("Pick an address from the suggestions so the map pin is right."); return; }
      onAdvance?.();
      return;
    }
    if (availableDays.length === 0) {
      setError("Mark at least one period of availability on the calendar.");
      return;
    }
    if (!existing && daysToBlocks(availableDays).length !== 1) {
      setError("Choose one date range per post. Create a new post for other dates.");
      return;
    }
    if (!priceNight && !priceWeek && !priceMonth) {
      setError("Give a price for at least one period.");
      return;
    }
    if (!coords) {
      setError("Pick an address from the suggestions so the map pin is right.");
      return;
    }

    if (offerSwap && !swapDestination.trim()) {
      setError("Enter a city or area where you'd like to stay.");
      return;
    }

    if (flow && !preview) { if (wizard) onAdvance?.(); else showStep(true); return; }

    setSaving(true);
    wizard?.setBusy(true);
    try {
      const response = await fetch(existing ? `/api/listings/${existing.id}` : "/api/listings", {
        method: existing ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          description: description || undefined,
          summary: summary || undefined,
          swapDestination: offerSwap ? swapDestination.trim() : null,
          address,
          lat: coords?.lat ?? null,
          lng: coords?.lng ?? null,
          priceNightCents: priceNight ? Math.round(Number(priceNight) * 100) : null,
          priceWeekCents: priceWeek ? Math.round(Number(priceWeek) * 100) : null,
          priceMonthCents: priceMonth ? Math.round(Number(priceMonth) * 100) : null,
          roomType,
          flatmateCount: roomType === "shared" ? Number(flatmateCount) : null,
          maxGuests: Number(maxGuests),
          flintaOnly,
          anmeldung: anmeldung && hasAnmeldung(country),
          petsAllowed,
          depositCents: Math.round(Number(deposit) * 100),
          minNights: minNights ? Number(minNights) : null,
          maxNights: maxNights ? Number(maxNights) : null,
          blocks: daysToBlocks(availableDays),
          flexibleDays: existing?.flexibleDays.map(fromDayNumber) ?? [],
          photoKeys,
          fairRentPledge: pledged,
        }),
      });

      const body = (await response.json()) as { error?: string; id?: number; needsPublishingMembership?: boolean };
      if (!response.ok) {
        setNeedsPublishingAccess(body.needsPublishingMembership === true);
        if (body.needsPublishingMembership) savePublishingDraft({ title, description, summary, offerSwap, swapDestination, address, coords, priceNight, priceWeek, priceMonth, roomType, flatmateCount, maxGuests, flintaOnly, anmeldung, country, petsAllowed, deposit, minNights, maxNights, photoKeys, pledged, availableDays }, wizard?.draftPath);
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
      router.push(existing ? `/listing/${body.id}` : `/explore?tab=people&offer=${body.id}&posted=${body.id}`);
    } catch {
      setError("Couldn’t save your post. Please try again.");
    } finally {
      setSaving(false);
      wizard?.setBusy(false);
    }
  }

  const rates = ([["night", priceNight], ["week", priceWeek], ["month", priceMonth]] as const)
    .filter(([, v]) => v).map(([p, v]) => `${symbol}${v} / ${p}`).join(" · ");

  return (
    <form id={wizard?.formId} noValidate={Boolean(wizard)} onSubmit={submit} suppressHydrationWarning>
      {flow && (preview ? (
        <>
          {!wizard && <StepBar step={3} back={() => showStep(false)} />}
          <h1 className="v6-h1">Ready to share?</h1>
          <p className="mt-2 text-[0.9375rem] text-ink-muted">Visitors see the area, dates, rates, short description and first photo. Approved members can also see your name, full description and photo gallery. Your street address stays off the post.</p>
          {photoKeys.length > 0 && (
            <div className="-mx-5 mt-5 flex gap-2 overflow-x-auto px-5 no-scrollbar sm:mx-0 sm:px-0">
              {photoKeys.map((k) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img key={k} src={photoUrl(k, 400)} alt="" className="aspect-[4/3] w-44 shrink-0 object-cover" />
              ))}
            </div>
          )}
          <p className="mt-5 text-[1.25rem] font-medium leading-snug">{title}</p>
          <p className="mt-1 text-sm text-ink-muted">{address}</p>
          <dl className="mt-4 border-t border-[#E8E1D6]">
            <PreviewRow label="Type">
              {roomType === "whole_flat" ? "Whole flat" : `Room, ${flatmateCount} already living there`} · sleeps {maxGuests}
            </PreviewRow>
            <PreviewRow label="Rates">{rates || "None yet"}</PreviewRow>
            <PreviewRow label="Deposit">{Number(deposit) > 0 ? `${symbol}${deposit}` : "None"}</PreviewRow>
            <PreviewRow label="Free">
              {daysToBlocks(availableDays).map((b) => formatRange(toDayNumber(b.start), toDayNumber(b.end))).join(", ") || "No dates marked"}
            </PreviewRow>
            <PreviewRow label="Length of stay">
              {stayLengthLabel(Number(minNights) || null, Number(maxNights) || null)}
            </PreviewRow>
            <PreviewRow label="Also">
              {[flintaOnly && "FLINTA only", anmeldung && hasAnmeldung(country) && "Anmeldung possible", petsAllowed && "Pets allowed"]
                .filter(Boolean).join(" · ") || "Nothing else"}
            </PreviewRow>
            {offerSwap && <PreviewRow label="Swap destination">{swapDestination.trim()}</PreviewRow>}
            <PreviewRow label="Fair Rent Pledge">{pledged ? "Signed" : "Not signed"}</PreviewRow>
          </dl>
          {summary && <p className="mt-5 text-[0.9375rem] font-medium text-ink">{summary}</p>}
          {description && <p className="mt-5 whitespace-pre-wrap text-[0.9375rem] leading-relaxed text-ink-soft">{description}</p>}
          <PreviewNote />
        </>
      ) : !wizard && (
        <>
          <StepBar step={2} back="/post" />
          <h1 className="v6-h1">Tell us about your home.</h1>
          <p className="mt-2 text-[0.9375rem] text-ink-muted">People will message you directly on Telegram.</p>
        </>
      ))}

      <div hidden={preview} className={flow && !wizard ? "mt-8 space-y-8" : "space-y-8"}>
      <div data-publishing-step hidden={Boolean(wizard && wizard.step !== 0)} className="space-y-8">
      {aiEnabled && !existing && <CreateWithAi onDraft={applyDraft} />}
      <Section title="The place">
        <div>
          <label className="label" htmlFor="title">Title</label>
          <input suppressHydrationWarning id="title" required maxLength={120} className="field" value={title}
                 onChange={(e) => setTitle(e.target.value)}
                 placeholder="Sunny room in Neukölln, quiet courtyard" />
        </div>

        <div>
          <label className="label" htmlFor="summary">Short description <span className="font-normal text-ink-faint">(optional)</span></label>
          <input suppressHydrationWarning id="summary" maxLength={160} className="field" value={summary}
                 onChange={(e) => setSummary(e.target.value)}
                 placeholder="Bright room with a balcony, two calm flatmates, close to the canal" />
          <p className="mt-1 text-xs text-ink-faint">
            Everyone can see this, including people who aren&apos;t members yet. Leave out your address and names.
            <span className="float-right tabular-nums">{summary.length}/160</span>
          </p>
        </div>

        <div>
          <label className="label" htmlFor="description">Description</label>
          <textarea suppressHydrationWarning id="description" rows={6} maxLength={4000} className="field resize-y"
                    value={description} onChange={(e) => setDescription(e.target.value)}
                    placeholder="What's it like? Who lives there? Anything worth knowing." />
          <p className="mt-1 text-xs text-ink-faint">
            Write it in your own words. Only approved members see it.
          </p>
        </div>

        <div>
          <label className="label" htmlFor="address">Address or nearest cross street</label>
          <AddressInput value={address} onChange={setAddress}
                        coords={coords} onCoordsChange={setCoords} onCountryChange={setCountry} />
        </div>

        <div>
          <span className="label">Photos</span>
          <PhotoUploader keys={photoKeys} onChange={setPhotoKeys} />
        </div>
      </Section>

      </div>
      <div data-publishing-step hidden={Boolean(wizard && wizard.step !== 1)} className="space-y-8">
      <Section title="What kind of place">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="roomType">Whole flat or shared</label>
            <select suppressHydrationWarning id="roomType" className="field" value={roomType}
                    onChange={(e) => setRoomType(e.target.value as "whole_flat" | "shared")}>
              <option value="whole_flat">The whole flat</option>
              <option value="shared">A room in a shared flat</option>
            </select>
          </div>

          {roomType === "shared" && (
            <div>
              <label className="label" htmlFor="flatmates">People already living there</label>
              <input suppressHydrationWarning id="flatmates" type="number" min={0} max={20} className="field"
                     value={flatmateCount} onChange={(e) => setFlatmateCount(e.target.value)} />
            </div>
          )}

          <div>
            <label className="label" htmlFor="maxGuests">Sleeps how many</label>
            <input suppressHydrationWarning id="maxGuests" type="number" min={1} max={20} required className="field"
                   value={maxGuests} onChange={(e) => setMaxGuests(e.target.value)} />
          </div>
        </div>

        {hasAnmeldung(country) && (
          <label className="flex items-start gap-2.5 cursor-pointer">
            <input suppressHydrationWarning type="checkbox" className="mt-0.5" checked={anmeldung}
                   onChange={(e) => setAnmeldung(e.target.checked)} />
            <span className="text-sm">
              <span className="font-medium">Anmeldung possible</span>
              <span className="block text-ink-soft text-xs mt-0.5">
                The person staying can register at this address.
              </span>
            </span>
          </label>
        )}

        <label className="flex items-start gap-2.5 cursor-pointer">
          <input suppressHydrationWarning type="checkbox" className="mt-0.5" checked={petsAllowed}
                 onChange={(e) => setPetsAllowed(e.target.checked)} />
          <span className="text-sm font-medium">Pets allowed</span>
        </label>

        <label className="flex items-start gap-2.5 cursor-pointer">
          <input suppressHydrationWarning type="checkbox" className="mt-0.5" checked={flintaOnly}
                 onChange={(e) => setFlintaOnly(e.target.checked)} />
          <span className="text-sm">
            <span className="font-medium">FLINTA only</span>
            <span className="block text-ink-soft text-xs mt-0.5">
              Shown as a badge on your listing.
            </span>
          </span>
        </label>
      </Section>

      <Section title="Money"
               hint={`Fill in whichever rates you offer, in ${currencyName}: the currency of the address. People searching a long stay will see your monthly rate, short stays the nightly one.`}>
        <div className="space-y-2">
          <RateField label="Per night" symbol={symbol} value={priceNight} onChange={setPriceNight} />
          <RateField label="Per week" symbol={symbol} value={priceWeek} onChange={setPriceWeek} />
          <RateField label="Per month" symbol={symbol} value={priceMonth} onChange={setPriceMonth} />
        </div>

        <div className="pt-2">
          <label className="label" htmlFor="deposit">Deposit ({symbol}, 0 for none)</label>
          <input suppressHydrationWarning id="deposit" type="number" min={0} step="1" className="field sm:max-w-48"
                 value={deposit} onChange={(e) => setDeposit(e.target.value)} />
        </div>
      </Section>

      <Section title="When it's free" hint={existing ? "Changing dates needs publishing access after launch." : "Choose one date range within a year of posting."}>
        <AvailabilityEditor days={availableDays} onChange={setAvailableDays} />

        <div className="grid gap-4 sm:grid-cols-2 pt-4 border-t border-line">
          <div>
            <label className="label" htmlFor="minNights">Shortest stay you'd accept</label>
            <input suppressHydrationWarning id="minNights" type="number" min={1} max={365} className="field"
                   placeholder="No minimum" value={minNights}
                   onChange={(e) => setMinNights(e.target.value)} />
          </div>
          <div>
            <label className="label" htmlFor="maxNights">Longest stay you'd accept</label>
            <input suppressHydrationWarning id="maxNights" type="number" min={1} max={365} className="field"
                   placeholder="No maximum" value={maxNights}
                   onChange={(e) => setMaxNights(e.target.value)} />
          </div>
          <p className="sm:col-span-2 text-xs text-ink-faint">
            Leave these blank if you're open to anything. People searching for
            slightly different dates will still see your place, with a note
            about what doesn't line up.
          </p>
        </div>
      </Section>

      <Section title="Swap" hint="Optional. Let approved members know if you’d also swap during the dates above.">
        <label className="flex items-start gap-2.5">
          <input suppressHydrationWarning type="checkbox" className="mt-0.5" checked={offerSwap}
                 onChange={(e) => setOfferSwap(e.target.checked)} />
          I’m open to a home swap
        </label>
        {offerSwap && (
          <div>
            <label className="label" htmlFor="swap-destination">Where would you like to stay?</label>
            <input suppressHydrationWarning id="swap-destination" className="field" placeholder="City or area"
                   required maxLength={120} value={swapDestination} onChange={(e) => setSwapDestination(e.target.value)} />
          </div>
        )}
      </Section>

      <section className="border-t border-[#E8E1D6] pt-6">
        <label className="flex items-start gap-2.5 cursor-pointer">
          <input suppressHydrationWarning type="checkbox" className="mt-0.5" required checked={pledged}
                 onChange={(e) => setPledged(e.target.checked)} />
          <span className="text-sm">
            <span className="font-medium">Fair Rent Pledge</span>
            <span className="block text-ink-soft mt-0.5">{FAIR_RENT_PLEDGE}</span>
          </span>
        </label>
      </section>

      </div>

      </div>

      {error && (
        <RetroError className="mt-6" title={needsPublishingAccess ? "Publishing access needed" : undefined}>
          <p>{error}</p>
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
          <Link href={existing ? "/my-listings" : "/"} className="btn btn-secondary">Cancel</Link>
        )}
        <button type="submit" disabled={saving} className="btn btn-primary">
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
        <input suppressHydrationWarning aria-label={label} type="number" min={0} step="1" className="field pr-12" value={value}
               placeholder="Optional" onChange={(e) => onChange(e.target.value)} />
        <span className="absolute right-3 top-1/2 -translate-y-1/2 text-sm text-ink-faint">{symbol}</span>
      </div>
    </div>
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

/**
 * Paste an old Telegram post and let Claude fill in the form. Everything stays
 * editable; the address still has to be picked from the suggestions.
 */
function CreateWithAi({ onDraft }: { onDraft: (draft: ListingDraft) => void }) {
  const [open, setOpen] = useState(false);
  const [post, setPost] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run() {
    setBusy(true);
    setError(null);
    const response = await fetch("/api/listings/draft", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ post }),
    });
    const body = (await response.json().catch(() => ({}))) as { draft?: ListingDraft; error?: string };
    setBusy(false);
    if (!response.ok || !body.draft) {
      setError(body.error ?? "Couldn't read that post.");
      return;
    }
    onDraft(body.draft);
    setDone(true);
    setOpen(false);
  }

  if (!open) {
    return (
      <section className="card p-5 flex items-center justify-between gap-4 flex-wrap">
        <div>
          <p className="font-medium">{done ? "Filled in from your post" : "Already posted it on Telegram?"}</p>
          <p className="text-sm text-ink-soft mt-0.5">
            {done
              ? "Check every field below and pick the address from the suggestions."
              : "Paste the post and we'll fill in the form for you."}
          </p>
        </div>
        <button type="button" onClick={() => setOpen(true)} className="btn btn-secondary">
          {done ? "Try another post" : "Create with AI"}
        </button>
      </section>
    );
  }

  return (
    <section className="card p-5 space-y-3">
      <label className="label" htmlFor="ai-post">Your Telegram post</label>
      <textarea suppressHydrationWarning id="ai-post" rows={8} maxLength={6000} className="field resize-y" value={post}
                onChange={(e) => setPost(e.target.value)}
                placeholder="Paste the whole post, with the dates and the price." />
      <p className="text-xs text-ink-faint">
        It's read by Claude, an AI by Anthropic, only to fill in this form. Nothing is posted until you press Post it.
      </p>
      {error && <RetroError>{error}</RetroError>}
      <div className="flex justify-end gap-2">
        <button type="button" onClick={() => setOpen(false)} className="btn btn-secondary">Cancel</button>
        <button type="button" onClick={run} disabled={busy || post.trim().length < 20} className="btn btn-primary">
          {busy ? "Reading…" : "Fill in the form"}
        </button>
      </div>
    </section>
  );
}
