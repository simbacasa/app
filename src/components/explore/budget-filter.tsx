"use client";

import { useId, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useExploreNavigate } from "@/components/explore/updates";
import { ListingInfoIcon } from "@/components/listing-info-icon";
import { RetroDropdown } from "@/components/retro-dropdown";
import { FilterArrow, FilterWindow } from "@/components/explore/filter-window";
import { budgetCurrencies, currencyOptions, formatMoney } from "@/lib/currency";
import { isPricePeriod, suggestBudgetPeriod, type BudgetPeriod } from "@/lib/pricing";
import { exploreHref } from "@/lib/explore-href";

const labels = {
  en: { night: "Per night", week: "Per week", month: "Per month", total: "Entire stay" },
  de: { night: "Pro Nacht", week: "Pro Woche", month: "Pro Monat", total: "Gesamter Aufenthalt" },
};
const suffix = {
  en: { night: "/night", week: "/week", month: "/month", total: " total" },
  de: { night: "/Nacht", week: "/Woche", month: "/Monat", total: " gesamt" },
};

export function ExploreBudgetFilter({ tab, locale, currency, nights, lengthNights = 0 }: {
  tab: "homes" | "people";
  locale: "en" | "de";
  currency?: string;
  nights: number;
  /** A chosen length of stay without dates, in nights. */
  lengthNights?: number;
}) {
  const params = useSearchParams();
  const navigate = useExploreNavigate();
  const formId = useId();
  const de = locale === "de";
  const allowTotal = nights > 0;
  // Rent is mostly thought of per month, so that is the start until the stay says otherwise.
  const suggestedUnit = suggestBudgetPeriod(nights || lengthNights || 30);
  const rawUnit = params.get("budgetUnit");
  const rawAmount = params.get("maxPrice");
  const crossCurrency = tab === "homes";
  const options = currencyOptions([currency ?? "EUR", ...budgetCurrencies]);
  const storedCurrency = params.get("budgetCurrency");
  const effectiveCurrency = crossCurrency && storedCurrency && /^[A-Z]{3}$/.test(storedCurrency) ? storedCurrency : currency ?? (crossCurrency ? "EUR" : undefined);
  const [chosenCurrency, setChosenCurrency] = useState(effectiveCurrency ?? "EUR");
  const [reviewAmount, setReviewAmount] = useState(false);
  const active = Boolean(effectiveCurrency && rawAmount?.trim() && Number.isFinite(Number(rawAmount)) &&
    Number(rawAmount) >= 0 && (rawUnit !== "total" || allowTotal));
  const activeUnit = isPricePeriod(rawUnit) || (allowTotal && rawUnit === "total") ? rawUnit : "night";
  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState("");
  const [unit, setUnit] = useState<BudgetPeriod>(suggestedUnit);
  const title = "Budget";
  const button = active && effectiveCurrency
    ? `${tab === "people" ? "" : de ? "Bis " : "Up to "}${formatMoney(Math.round(Number(rawAmount) * 100), effectiveCurrency, true, locale)}${suffix[locale][activeUnit]}`
    : title;

  function apply(value: string) {
    const next = new URLSearchParams(params.toString());
    next.delete("maxPrice");
    next.delete("budgetCurrency");
    next.delete("budgetUnit");
    next.delete("n");
    if (effectiveCurrency && value.trim() && Number.isFinite(Number(value)) && Number(value) >= 0) {
      next.set("maxPrice", value);
      if (crossCurrency) next.set("budgetCurrency", chosenCurrency);
      next.set("budgetUnit", unit === "total" && !allowTotal ? suggestedUnit : unit);
    }
    navigate(exploreHref(tab, next));
    setOpen(false);
  }

  return <div className="relative">
    <button type="button" aria-haspopup="dialog" aria-expanded={open}
      className={`v3-retro-btn btn-everyday flex min-h-11 w-full min-w-0 items-center justify-center gap-1 px-1 text-center text-sm monetary-amount md:justify-start md:text-left text-petrol max-md:shadow-none md:px-3 ${active ? "explore-budget-active" : ""}`}
      aria-current={active ? "true" : undefined}
      onClick={() => {
        if (open) return setOpen(false);
        setChosenCurrency(effectiveCurrency ?? "EUR");
        setReviewAmount(false);
        setAmount(active ? rawAmount ?? "" : "");
        setUnit(active ? activeUnit : suggestedUnit);
        setOpen(true);
      }}>
      <ListingInfoIcon name="money" className={`!size-[1.125rem] ${active ? "max-md:hidden" : ""}`} />
      <span className="min-w-0">{button}</span>
      {!active && <FilterArrow />}
    </button>
    {open && <FilterWindow title={title} onClose={() => setOpen(false)} framed compactFrame centerCompact
      footer={<div className="flex flex-wrap justify-end gap-2">
        <button type="button" className="btn btn-secondary" onClick={() => apply("")}>{de ? "Zurücksetzen" : "Reset"}</button>
        <button type="submit" form={formId} disabled={!effectiveCurrency} className="btn btn-primary">{de ? "Ergebnisse ansehen" : "Show results"}</button>
      </div>}>
      <form id={formId} className="space-y-3" onSubmit={event => { event.preventDefault(); apply(amount); }}>
        <label className="block text-sm" htmlFor={`${formId}-amount`}>
          {tab === "people" ? (de ? "Dein Preis" : "Your rate") : (de ? "Maximales Budget" : "Maximum budget")}
          {!crossCurrency && currency && ` (${currency})`}
        </label>
        <div className="flex items-center gap-2">
        <input id={`${formId}-amount`} type="number" min={0} step="0.01" inputMode="decimal" disabled={!effectiveCurrency}
          className="field monetary-amount" aria-describedby={`${formId}-empty`} value={amount} onChange={event => { setAmount(event.target.value); setReviewAmount(false); }} />
        <span id={`${formId}-empty`} className="sr-only">{de ? "Leer lassen für keine Grenze." : "Leave empty for no limit."}</span>
        {crossCurrency && <RetroDropdown label={de ? "Währung" : "Budget currency"} value={chosenCurrency}
          options={currencyOptions(options.map(option => option.value), [chosenCurrency])} onChange={value => {
            if (value === chosenCurrency) return;
            if (amount.trim()) { setAmount(""); setReviewAmount(true); }
            setChosenCurrency(value);
          }} />}
        </div>
        {reviewAmount && <p role="status" className="text-sm text-ink-muted">{de ? "Gib den Betrag in der neuen Währung ein." : "Enter the amount again in the new currency."}</p>}
        {!effectiveCurrency && <p className="text-sm text-ink-muted">{de ? "Wähle zuerst eine Stadt." : "Choose a city first to set the currency."}</p>}
        {tab === "people" && currency && <p className="text-sm text-ink-muted">{de ? "Vergleiche deinen Preis mit den Budgets der Suchenden." : "Compare your rate with each member’s budget."}</p>}
        <div role="group" aria-label={de ? "Zeitraum" : "Budget period"} className="grid grid-cols-3 gap-1">
          {(Object.keys(labels[locale]) as BudgetPeriod[]).filter(value => value !== "total" || allowTotal).map(value =>
            <button type="button" key={value} aria-pressed={unit === value}
              className={`btn btn-secondary retro-compact-control min-w-0 !px-1 ${value === "total" ? "col-span-full" : ""}`}
              onClick={() => setUnit(value)}>{labels[locale][value]}</button>)}
        </div>
      </form>
    </FilterWindow>}
  </div>;
}
