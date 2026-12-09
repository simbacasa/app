"use client";

import { useState } from "react";
import { RetroDialog } from "@/components/v6/retro-dialog";
import { SearchForm } from "@/components/search-form";

/** For when browsing isn't enough: the full search, with dates and budget, in a pop-up. */
export function DetailedSearch({ tab, label = "+ Add dates and budget", quiet = false }: {
  tab: "homes" | "people"; label?: string; quiet?: boolean;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} aria-haspopup="dialog" className={quiet ? "v6-link inline-flex min-h-11 items-center text-sm" : "v3-retro-btn inline-flex min-h-10 items-center px-4 text-sm font-medium text-petrol"}>
        {label}
      </button>
      {open && (
        <RetroDialog title={tab === "homes" ? "Find a home" : "Who's looking"} onClose={() => setOpen(false)}
                     sheet bodyClassName="px-0 pt-2 pb-2 text-left">
          <SearchForm mode={tab === "homes" ? "homes" : "people"} onSearch={() => setOpen(false)} />
        </RetroDialog>
      )}
    </>
  );
}
