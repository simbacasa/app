"use client";

import { useRef, useState, type ReactNode } from "react";
import { RetroDialog } from "@/components/v6/retro-dialog";

export function ExperienceStoriesDialog({ count, children }: { count: number; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);

  function close() {
    setOpen(false);
    requestAnimationFrame(() => trigger.current?.focus({ preventScroll: true }));
  }

  return <>
    <button ref={trigger} type="button" className="btn btn-secondary mt-4" aria-haspopup="dialog" onClick={() => setOpen(true)}>
      See all {count} experiences ›
    </button>
    {open && <RetroDialog title="Home sharing experiences" onClose={close} writing={count > 2} lockScroll wide>
      {children}
    </RetroDialog>}
  </>;
}
