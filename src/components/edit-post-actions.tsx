"use client";

import Link from "next/link";
import { createContext, useContext } from "react";
import { createPortal } from "react-dom";

/** The bar at the bottom of the window around a saved post. */
export const EditPostBar = createContext<HTMLElement | null>(null);

/** Cancel and Save changes, always in reach in the window's bottom bar. */
export function EditPostActions({ formId, cancelHref, saving, disabled }: {
  formId: string;
  cancelHref: string;
  saving: boolean;
  disabled: boolean;
}) {
  const bar = useContext(EditPostBar);
  return bar && createPortal(<div className="flex items-stretch justify-between gap-2">
    <Link data-edit-cancel="" href={cancelHref} className="btn btn-secondary">Cancel</Link>
    <button type="submit" form={formId} disabled={disabled} className="btn publishing-primary">
      {saving ? "Saving…" : <>Save<span className="max-sm:sr-only"> changes</span></>}
    </button>
  </div>, bar);
}
