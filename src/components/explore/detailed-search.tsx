"use client";

import { useState } from "react";
import { RetroDialog } from "@/components/v6/retro-dialog";
import { SearchForm } from "@/components/search-form";

/** For when browsing isn't enough: the full search, with dates and budget, in a pop-up. */
export function DetailedSearch({ tab }: { tab: "homes" }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} aria-haspopup="dialog" className="v3-retro-btn inline-flex min-h-10 items-center px-4 text-sm font-medium text-petrol">
        + Add dates and budget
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
