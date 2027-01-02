"use client";

import { useRef, useState } from "react";
import { HouseRulesContent } from "./house-rules";
import { RetroDialog } from "./v6/retro-dialog";

export function HouseRulesDialog({ onClose }: { onClose: () => void }) {
  return (
    <RetroDialog title="House Rules" clipboard writing lockScroll onClose={onClose} closeLabel="Close House Rules">
      <HouseRulesContent />
    </RetroDialog>
  );
}

export function HouseRulesTrigger({ label = "Explore our House Rules", className = "font-retro text-lg text-petrol" }: {
  label?: string; className?: string;
}) {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  return (
    <>
      <button ref={trigger} type="button" aria-haspopup="dialog" onClick={() => setOpen(true)}
              className={`v6-link action-text inline-flex min-h-11 cursor-pointer items-center ${className}`}>
        {label}
      </button>
      {open && <HouseRulesDialog onClose={() => {
        setOpen(false);
        requestAnimationFrame(() => trigger.current?.focus({ preventScroll: true }));
      }} />}
    </>
  );
}
