"use client";

import { useId, useState, type ReactNode } from "react";
import Image from "next/image";
import { Mascot } from "./brand/mascot";
import { RetroError } from "./v6/retro-error";
import { contribution, type MembershipLocale } from "@/lib/membership-contract";
import {
  ANNUAL_CONTRIBUTION_EUROS, annualContributionOption, MIN_MONTHLY_EUROS, MIN_SUPPORTER_CONTRIBUTION_EUROS, SUPPORTER_CONTRIBUTION_PRESETS, recurringContributionCents,
  type AnnualContributionOption, type MembershipInterval,
} from "@/lib/membership-contribution";

export function MembershipPicker({ onContinue, locale = "en", initial, initialOption, fixedInterval = "year", action, beforeAction, onContributionChange, taxNote, editorial = false, compact = false, contributionPreview = false }: {
  onContinue?: (amount: number, interval: MembershipInterval, option?: AnnualContributionOption) => void;
  locale?: MembershipLocale;
  initial?: number;
  initialOption?: AnnualContributionOption;
  fixedInterval?: MembershipInterval;
  action?: string;
  onContributionChange?: () => void;
  beforeAction?: (amount: number, interval: MembershipInterval) => ReactNode;
  taxNote?: string | null;
  editorial?: boolean;
  compact?: boolean;
  contributionPreview?: boolean;
}) {
  const de = locale === "de";
  const id = useId();
  const interval = fixedInterval;
  const annual = interval === "year";
  const [option, setOption] = useState(() => initial === undefined ? "mighty" : annualContributionOption(initial * 100, initialOption));
  const [value, setValue] = useState(() => {
    if (initial !== undefined && (!annual || annualContributionOption(initial * 100, initialOption) === "custom")) {
      return String(initial);
    }
    return "";
  });
  const [playing, setPlaying] = useState<AnnualContributionOption | null>(null);
  const custom = !annual || option === "custom";
  const cents = recurringContributionCents(custom ? value : ANNUAL_CONTRIBUTION_EUROS[option], interval, option);
  const invalidSupporter = annual && option === "custom" && value !== "" && cents === null;
  const period = annual ? (de ? "Jahr" : "year") : (de ? "Monat" : "month");
  const minimum = annual ? MIN_SUPPORTER_CONTRIBUTION_EUROS : MIN_MONTHLY_EUROS;
  const options = [
    { key: "happy", label: "Happy Roar", artwork: null, animation: null,
      description: de ? "Unsere günstigste Mitgliedschaft." : "Our most affordable membership." },
    { key: "mighty", label: "Mighty Roar", artwork: "/brand/membership/happy-roar.png", animation: "/brand/membership/happy-roar.webm",
      description: de ? "Unser Vorschlag für deinen Jahresbeitrag." : "Our suggested annual contribution." },
    { key: "custom", label: "Supporter Roar", artwork: "/brand/membership/supporter-roar-centred.png", animation: "/brand/membership/supporter-roar-centred.webm",
      description: de ? "Für alle, die etwas mehr beitragen möchten." : "For those who would like to give a little extra." },
  ] as const;

  function changeAmount(next: string) {
    if (next === value) return;
    if (recurringContributionCents(next, interval, option) !== cents) onContributionChange?.();
    setValue(next);
  }

  const amountField = <div>
    <label htmlFor={`${id}-amount`} className="block text-sm">{de ? "Gesamtbeitrag pro" : "Total contribution per"} {period}</label>
    <input id={`${id}-amount`} className="field mt-1 w-full max-w-36" inputMode="numeric" value={value}
      onChange={event => changeAmount(event.target.value)} aria-invalid={Boolean(value && cents === null)} aria-describedby={`${id}-minimum`} />
    <p id={`${id}-minimum`} className="mt-1 text-sm text-ink-muted">
      {de ? "Ganze Euro ab" : "Whole euros from"} {contribution(minimum * 100, locale)}.
    </p>
  </div>;

  return <div className="space-y-4">
    {annual && <div className="@container"><fieldset className={`grid min-w-0 ${compact ? "" : "@3xl:auto-rows-fr @3xl:grid-cols-3"} ${editorial ? "gap-2.5 md:gap-3" : "gap-3"}`}>
      <legend className="sr-only">{de ? "Jahresbeitrag auswählen" : "Choose an annual contribution"}</legend>
      {options.map(({ key, label, artwork, animation, description }) => {
        const selected = key === option;
        const animate = selected && playing === key;
        const artworkPosition = `absolute left-1/2 -translate-x-1/2 ${key === "custom" ? "-top-3 size-20" : "-top-4 size-[5.75rem]"}`;
        const stopAnimation = () => setPlaying(current => current === key ? null : current);
        const background = selected ? "bg-[color-mix(in_srgb,var(--pastel-seafoam,#a8cdc0)_58%,#f4eed8)]" : "bg-paper";
        const price = (key === "custom" ? minimum : ANNUAL_CONTRIBUTION_EUROS[key]) * 100;
        return <div key={key} className={`relative flex min-w-0 flex-col border border-petrol ${editorial ? "px-4 py-2 md:py-3.5" : "px-3 py-2.5"} has-[:focus-visible]:z-10 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 ${background} ${key === "mighty" ? "shadow-[inset_0_2px_0_#d8ae59]" : ""}`}>
          <span className={`flex items-start justify-between gap-1 ${editorial ? "min-h-6 md:min-h-8" : "min-h-8"}`}>
            <span className="flex min-w-0 items-center gap-1.5">
              <input type="radio" id={`${id}-${key}`} name={id} checked={selected} onChange={() => {
                onContributionChange?.();
                setOption(key);
                if (key === "custom") {
                  setValue(String(SUPPORTER_CONTRIBUTION_PRESETS[0]));
                }
                setPlaying(window.matchMedia("(prefers-reduced-motion: reduce)").matches ? null : key);
              }} className="shrink-0 accent-petrol" />
              <label htmlFor={`${id}-${key}`} className="cursor-pointer font-retro text-lg leading-tight after:absolute after:inset-0">{label}</label>
            </span>
          </span>
          <span className="grid min-w-0 grid-cols-[minmax(0,1fr)_5rem] items-start gap-1">
            <span className="min-w-0">
              {key === "custom" && selected ? (
                <span className="relative z-[1] flex items-center gap-1 whitespace-nowrap text-petrol">
                  <label htmlFor={`${id}-supporter-amount`} className="sr-only">
                    {de ? "Gesamtbeitrag pro Jahr" : "Total contribution per year"}
                  </label>
                  <span aria-hidden="true" className="display text-3xl leading-none">€</span>
                  <input id={`${id}-supporter-amount`} className="field min-h-11 w-20 min-w-0 px-2 font-serif text-2xl"
                    inputMode="numeric" value={value} onChange={event => changeAmount(event.target.value)}
                    aria-invalid={Boolean(value && cents === null)} aria-describedby={`${id}-supporter-minimum`} />
                  <span className="text-xs">/ {period}</span>
                </span>
              ) : (
                <span className={`flex items-center whitespace-nowrap text-petrol ${editorial ? "h-9 md:h-10" : "h-10"}`}>
                  <span className="display monetary-amount text-3xl leading-none">
                    {contribution(price, locale)}{key === "custom" && "+"}
                  </span>
                  <span className="ml-1 text-xs">/ {period}</span>
                </span>
              )}
              <span className="mt-1 block text-sm leading-tight text-ink-soft">{description}</span>
            </span>
            <span className="relative -mt-1 flex h-[3.875rem] w-20 shrink-0 items-center justify-center overflow-hidden [image-rendering:pixelated]">
              {artwork && animation ? (
                <>
                  <Image src={artwork} alt="" width={512} height={512}
                    className={`${artworkPosition} ${animate ? "motion-safe:invisible" : ""}`} />
                  {animate && <video aria-hidden="true" className={`${artworkPosition} motion-reduce:hidden`}
                    src={animation} poster={artwork} width={512} height={512}
                    autoPlay muted playsInline onEnded={stopAnimation} onError={stopAnimation} />}
                </>
              ) : (
                <span onAnimationEnd={stopAnimation} className={animate ? "motion-safe:[&_.simba-mascot-sprite]:animate-[mascot-stride_0.48s_steps(6,jump-none)_2]" : undefined}>
                  <Mascot pose="run" className="[--mascot-width:4.75rem]" />
                </span>
              )}
            </span>
          </span>
          {selected && key === "custom" && <fieldset className="relative z-[1] mt-3 min-w-0 space-y-2">
              <legend className="sr-only">{de ? "Jahresbeitrag" : "Annual contribution"}</legend>
              <div className="flex flex-wrap gap-2">
                {SUPPORTER_CONTRIBUTION_PRESETS.map(amount => <button key={amount} type="button" aria-pressed={value === String(amount)}
                  className={`btn ${value === String(amount) ? "btn-primary" : "btn-secondary"}`}
                  onClick={() => changeAmount(String(amount))}>{contribution(amount * 100, locale)}</button>)}
              </div>
              <p id={`${id}-supporter-minimum`} className="text-sm text-ink-muted">
                {de ? "Ganze Euro ab" : "Whole euros from"} {contribution(minimum * 100, locale)}.
              </p>
            </fieldset>}
        </div>;
      })}
    </fieldset></div>}
    {invalidSupporter && <RetroError>
      <span>{de
        ? "Bitte gib einen vollen Eurobetrag ab 30 € ein."
        : "Please enter a whole euro amount of €30 or more."}</span>
    </RetroError>}
    {!annual && amountField}
    {annual && !editorial && <p className="text-sm text-ink-soft">{de
      ? "Alle drei Optionen bieten dieselben Vorteile. Wähle den Beitrag, der für dich passt."
      : "All three options include the same membership benefits. Choose the contribution that feels right for you."}</p>}
    {taxNote && <p className="text-sm text-ink-muted">{taxNote}</p>}
    {cents !== null && beforeAction?.(cents / 100, interval)}
    {!contributionPreview && <button type="button" className="btn btn-primary w-full sm:w-auto" disabled={cents === null || !onContinue}
      onClick={() => cents !== null && onContinue?.(cents / 100, interval, annual ? option : undefined)}>
      {action ?? (cents === null ? (de ? "Weiter" : "Continue") : `${de ? "Weiter" : "Continue"} · ${contribution(cents, locale)} / ${period}`)}
    </button>}
  </div>;
}
