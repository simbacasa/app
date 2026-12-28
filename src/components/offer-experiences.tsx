"use client";

import { useId, useRef, useState, type ReactNode } from "react";
import { RetroDialog } from "@/components/v6/retro-dialog";

import { ExperienceBreakdown, type ResponseKey } from "@/components/experience-breakdown";

export function OfferExperiences({ counts, hostName, children }: { hostName: string; counts: Record<ResponseKey, number>; children: ReactNode }) {
  const titleId = useId();
  const opener = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const total = counts.absolutely + counts.maybe + counts.no;
  if (!total) return null;

  function close() {
    setOpen(false);
    requestAnimationFrame(() => opener.current?.focus({ preventScroll: true }));
  }

  return (
    <section aria-labelledby={titleId} className="retro-card min-w-0 border border-petrol/35 bg-paper p-3 sm:p-4">
      <h2 id={titleId} className="v6-h2 text-petrol">Shared experiences.</h2>
      <p className="mt-1 text-sm text-ink-muted">
        {total} {total === 1 ? "review from a previous guest" : "reviews from previous guests"}
      </p>
      <ExperienceBreakdown counts={counts} name={hostName} as="host" />
      <button ref={opener} type="button" aria-haspopup="dialog" className="v6-link mt-1 inline-flex min-h-11 items-center text-left text-sm" onClick={() => setOpen(true)}>
        Read their experiences ›
      </button>
      {open && (
        <RetroDialog title="Shared experiences" onClose={close} writing={total > 2} lockScroll wide closeLabel="Close shared experiences"
          footer={<button type="button" className="btn btn-secondary" onClick={close}>Close</button>}>
          {children}
        </RetroDialog>
      )}
    </section>
  );
}
