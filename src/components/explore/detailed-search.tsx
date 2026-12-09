"use client";

import { useState } from "react";
import { RetroDialog } from "@/components/v6/retro-dialog";
import { SearchForm } from "@/components/search-form";

/** For when browsing isn't enough: the full search, with dates and budget, in a pop-up. */
export function DetailedSearch({ tab }: { tab: "homes" }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="v6-link inline-flex min-h-11 items-center text-sm">
        Search with dates and budget ›
      </button>
      {open && (
        <RetroDialog title="Find a home" onClose={() => setOpen(false)}
                     sheet bodyClassName="px-0 pt-2 pb-2 text-left">
          <SearchForm mode={tab} onSearch={() => setOpen(false)} />
        </RetroDialog>
      )}
    </>
  );
}
