"use client";

import { useRef, useState, type ReactNode } from "react";
import { RetroDialog } from "./v6/retro-dialog";

export function AvailabilityDialog({ label, title, wide = false, children }: {
  /** The words on the link. */
  label: string;
  title: string;
  /** Room for two months side by side. */
  wide?: boolean;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  return <>
    <button ref={trigger} type="button" aria-haspopup="dialog" className="v6-link action-text min-h-11 whitespace-nowrap text-sm"
      onClick={() => setOpen(true)}>{label} ›</button>
    {open && <RetroDialog title={title} wide={wide} lockScroll onClose={() => {
      setOpen(false);
      requestAnimationFrame(() => trigger.current?.focus({ preventScroll: true }));
    }}>{children}</RetroDialog>}
  </>;
}
