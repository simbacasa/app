"use client";

import { useId, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { RetroDialog } from "@/components/v6/retro-dialog";
import { formatMoney } from "@/lib/currency";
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

export function ExploreBudgetFilter({ tab, locale, currency, nights }: {
  tab: "homes" | "people";
  locale: "en" | "de";
  currency?: string;
  nights: number;
}) {
  const params = useSearchParams();
  const router = useRouter();
  const formId = useId();
  const de = locale === "de";
  const allowTotal = nights > 0;
  const rawUnit = params.get("budgetUnit");
  const rawAmount = params.get("maxPrice");
  const active = Boolean(currency && rawAmount?.trim() && Number.isFinite(Number(rawAmount)) &&
    Number(rawAmount) >= 0 && (rawUnit !== "total" || allowTotal));
  const activeUnit = isPricePeriod(rawUnit) || (allowTotal && rawUnit === "total") ? rawUnit : "night";
  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState("");
  const [unit, setUnit] = useState<BudgetPeriod>("night");
  const title = "Budget";
  const button = active && currency
    ? `${tab === "people" ? "" : de ? "Bis " : "Up to "}${formatMoney(Math.round(Number(rawAmount) * 100), currency, true)}${suffix[locale][activeUnit]}`
    : title;

  function apply(value: string) {
    const next = new URLSearchParams(params.toString());
    next.delete("maxPrice");
    next.delete("budgetUnit");
    next.delete("n");
    if (currency && value.trim() && Number.isFinite(Number(value)) && Number(value) >= 0) {
      next.set("maxPrice", value);
      next.set("budgetUnit", unit === "total" && !allowTotal ? suggestBudgetPeriod(nights) : unit);
    }
    router.push(exploreHref(tab, next), { scroll: false });
    setOpen(false);
  }

  return <>
    <button type="button" aria-haspopup="dialog"
      className={`v3-retro-btn btn-everyday flex min-h-11 w-full min-w-0 items-center justify-center px-1 text-center text-sm text-petrol max-md:shadow-none md:px-3 ${active ? "explore-budget-active" : ""}`}
      aria-current={active ? "true" : undefined}
      onClick={() => {
        setAmount(active ? rawAmount ?? "" : "");
        setUnit(active ? activeUnit : suggestBudgetPeriod(nights));
        setOpen(true);
      }}>
      {button}
    </button>
    {open && <RetroDialog title={title} onClose={() => setOpen(false)} framed compactFrame centerCompact lockScroll
      footer={<div className="flex flex-wrap justify-end gap-2">
        <button type="button" className="btn btn-secondary" onClick={() => apply("")}>{de ? "Zurücksetzen" : "Reset"}</button>
        <button type="submit" form={formId} disabled={!currency} className="btn btn-primary">{de ? "Anwenden" : "Apply"}</button>
      </div>}>
      <form id={formId} className="space-y-3" onSubmit={event => { event.preventDefault(); apply(amount); }}>
        <label className="block text-sm" htmlFor={`${formId}-amount`}>
          {tab === "people" ? (de ? "Dein Preis" : "Your rate") : (de ? "Maximales Budget" : "Maximum budget")}
          {currency && ` (${currency})`}
        </label>
        <input id={`${formId}-amount`} type="number" min={0} step="0.01" inputMode="decimal" disabled={!currency}
          className="field" placeholder={de ? "Beliebig" : "Any"} value={amount} onChange={event => setAmount(event.target.value)} />
        {!currency && <p className="text-sm text-ink-muted">{de ? "Wähle zuerst eine Stadt." : "Choose a city first to set the currency."}</p>}
        {tab === "people" && currency && <p className="text-sm text-ink-muted">{de ? "Vergleiche deinen Preis mit den Budgets der Suchenden." : "Compare your rate with each member’s budget."}</p>}
        <div role="group" aria-label={de ? "Zeitraum" : "Budget period"} className="grid grid-cols-3 gap-1">
          {(Object.keys(labels[locale]) as BudgetPeriod[]).filter(value => value !== "total" || allowTotal).map(value =>
            <button type="button" key={value} aria-pressed={unit === value}
              className={`btn btn-secondary retro-compact-control min-w-0 !px-1 ${value === "total" ? "col-span-full" : ""}`}
              onClick={() => setUnit(value)}>{labels[locale][value]}</button>)}
        </div>
      </form>
    </RetroDialog>}
  </>;
}
