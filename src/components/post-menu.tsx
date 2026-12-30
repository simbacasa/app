"use client";

import { useState } from "react";
import { RetroDialog } from "./v6/retro-dialog";

export type PostMenuAction = { label: string; detail: string; onChoose: () => void };

/** What someone rarely needs on their own post, behind one button. */
export function PostMenu({ title, actions, disabled = false }: { title: string; actions: PostMenuAction[]; disabled?: boolean }) {
  const [open, setOpen] = useState(false);
  return <>
    <button type="button" className="btn btn-secondary" aria-haspopup="dialog" disabled={disabled} onClick={() => setOpen(true)}>More</button>
    {open && <RetroDialog title={title} onClose={() => setOpen(false)}>
      <ul className="space-y-2">
        {actions.map(({ label, detail, onChoose }) => <li key={label}>
          <button type="button" onClick={() => { setOpen(false); onChoose(); }}
            className="block w-full space-y-1 border border-line-strong bg-paper px-4 py-3 text-left hover:border-petrol hover:bg-petrol-tint focus-visible:outline-2">
            <span className="block font-medium text-petrol">{label}</span>
            <span className="block text-sm text-ink-muted">{detail}</span>
          </button>
        </li>)}
      </ul>
    </RetroDialog>}
  </>;
}
