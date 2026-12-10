"use client";

import { useState } from "react";
import { RetroDialog } from "@/components/v6/retro-dialog";
import { SearchForm } from "@/components/search-form";

/** For when browsing isn't enough: the full search, with dates and budget, in a pop-up. */
export function DetailedSearch({ tab, label = "Detailed search", quiet = false, initialOpen = false, scopedCountry, activeCount = 0 }: {
  tab: "homes" | "people"; label?: string; quiet?: boolean; initialOpen?: boolean; scopedCountry?: string; activeCount?: number;
}) {
  const [open, setOpen] = useState(initialOpen);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} aria-haspopup="dialog" className={quiet ? "v6-link inline-flex min-h-11 items-center text-sm" : "v3-retro-btn inline-flex min-h-11 shrink-0 items-center gap-1.5 px-3 text-sm font-medium text-petrol max-md:shadow-none md:px-4"}>
        {!quiet && (
          <span aria-hidden="true" className="flex w-3 flex-col items-center gap-0.5 md:hidden">
            <span className="h-px w-3 bg-current" />
            <span className="h-px w-2 bg-current" />
            <span className="h-px w-1 bg-current" />
          </span>
        )}
        {label}
        {activeCount > 0 && (
          <span className="min-w-4 bg-petrol px-1 text-center text-xs text-background">{activeCount}</span>
        )}
      </button>
      {open && (
        <RetroDialog title={tab === "homes" ? "Find a home" : "Find a guest"} onClose={() => setOpen(false)}
                     sheet bodyClassName="px-0 pt-2 pb-2 text-left">
          <SearchForm scopedCountry={scopedCountry} mode={tab === "homes" ? "homes" : "people"} onSearch={() => setOpen(false)} />
        </RetroDialog>
      )}
    </>
  );
}
