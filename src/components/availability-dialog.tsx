"use client";

import { useRef, useState, type ReactNode } from "react";
import { RetroDialog } from "./v6/retro-dialog";

export function AvailabilityDialog({ title, children }: { title: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  return <>
    <button ref={trigger} type="button" aria-haspopup="dialog" className="v6-link action-text min-h-11 whitespace-nowrap text-sm"
      onClick={() => setOpen(true)}>{title} ›</button>
    {open && <RetroDialog title={title} lockScroll onClose={() => {
      setOpen(false);
      requestAnimationFrame(() => trigger.current?.focus({ preventScroll: true }));
    }}>{children}</RetroDialog>}
  </>;
}
