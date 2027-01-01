"use client";

import { useId, useState } from "react";
import { RetroDialog } from "@/components/v6/retro-dialog";
import { SearchForm } from "@/components/search-form";

/** For when browsing isn't enough: the full search, with dates and budget, in a pop-up. */
export function DetailedSearch({ tab, label = "Detailed search", quiet = false, initialOpen = false, scopedCountry, activeCount = 0, homepage, canFilterSwaps = false, triggerClassName, phone, showIcon = true, locale = "en" }: {
  tab: "homes" | "people"; label?: string; quiet?: boolean; initialOpen?: boolean; scopedCountry?: string; activeCount?: number;
  canFilterSwaps?: boolean;
  homepage?: { city?: string; country?: string };
  triggerClassName?: string;
  /** Explore on phones has no room for these beside the button. */
  phone?: { swaps: boolean; sort?: "newest" | "fit"; activeCount: number };
  showIcon?: boolean;
  locale?: "en" | "de";
}) {
  const [open, setOpen] = useState(initialOpen);
  const formId = useId();
  const submitLabel = !homepage ? (locale === "de" ? "Ergebnisse ansehen" : "Show results")
    : locale === "de" ? (tab === "homes" ? "Angebote ansehen" : "Gesuche ansehen")
    : (tab === "homes" ? "Search homes" : "Find home seekers");
  const defaultTriggerClass = homepage
    ? "btn btn-primary btn-everyday min-h-11 shrink-0 gap-2 whitespace-nowrap px-2.5 text-center text-sm sm:px-3"
    : quiet ? "action-text v6-link inline-flex min-h-11 items-center text-sm"
      : "v3-retro-btn btn-everyday inline-flex min-h-11 shrink-0 items-center gap-1.5 px-3 text-sm font-medium text-petrol max-md:shadow-none md:px-4";
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} aria-haspopup="dialog" data-phone-active={Boolean(phone?.activeCount) || undefined} className={triggerClassName ?? defaultTriggerClass}>
        {showIcon && homepage && (
          <span aria-hidden="true" className="relative mr-0.5 size-3 border border-current after:absolute after:-bottom-1 after:-right-1 after:h-px after:w-1.5 after:rotate-45 after:bg-current" />
        )}
        {showIcon && !homepage && !quiet && (
          <span aria-hidden="true" className="flex w-3 flex-col items-center gap-0.5">
            <span className="h-px w-3 bg-current" />
            <span className="h-px w-2 bg-current" />
            <span className="h-px w-1 bg-current" />
          </span>
        )}
        {label}
        {activeCount > 0 && (
          <span className={phone && "max-md:hidden"}>({activeCount})</span>
        )}
        {phone && phone.activeCount > 0 && <span className="md:hidden">({phone.activeCount})</span>}
      </button>
      {open && (
        <RetroDialog title={homepage ? (tab === "homes" ? "Find a home" : "Find home seekers") : label} onClose={() => setOpen(false)}
                     framed writing compactFrame centerCompact lockScroll bodyClassName="px-0 text-left"
                     footer={<div className="flex flex-wrap justify-end gap-2">
                       {!homepage && <button type="reset" form={formId} className="btn btn-secondary retro-compact-control">{locale === "de" ? "Filter zurücksetzen" : "Reset filters"}</button>}
                       <button type="submit" form={formId} className="btn btn-primary min-h-11">{submitLabel}</button>
                     </div>}>
          <SearchForm formId={formId} phone={phone} canFilterSwaps={canFilterSwaps} locationInToolbar={!homepage} initialCity={homepage?.city} scopedCountry={homepage?.country ?? scopedCountry} mode={tab === "homes" ? "homes" : "people"} onSearch={() => setOpen(false)} />
        </RetroDialog>
      )}
    </>
  );
}
