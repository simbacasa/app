"use client";
import { useState, type ReactNode } from "react";
import { RetroDialog } from "@/components/v6/retro-dialog";

export function MembershipReviewWindow({ children, de }: { children: ReactNode; de: boolean }) {
  const [open, setOpen] = useState(true);
  return <>
    <button className="btn btn-secondary" type="button" onClick={() => setOpen(true)}>{de ? "Deine Mitgliedschaft" : "Your membership"}</button>
    {open && <RetroDialog title={de ? "Deine Mitgliedschaft" : "Your membership"} lockScroll seafoam onClose={() => setOpen(false)}>
      {children}
    </RetroDialog>}
  </>;
}
