"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { WindowTitleBar } from "./window-title-bar";

export function RetroDialog({
  title, onClose, children, footer, busy = false, bodyClassName = "px-4 py-4 sm:px-5", sheet = false,
}: {
  /** On a phone, fill the screen (forms); a centred window from sm up. */
  sheet?: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  busy?: boolean;
  bodyClassName?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget && !busy) onClose();
      }}
      className={`fixed inset-0 m-auto w-[calc(100%-1.5rem)] max-w-lg ${sheet ? "max-sm:h-dvh max-sm:max-h-none max-sm:w-full max-sm:max-w-none max-sm:border-0 max-sm:shadow-none" : ""} overflow-hidden border border-petrol-deep bg-background p-0 text-ink shadow-[4px_4px_0_var(--color-petrol-deep)] backdrop:bg-ink/50`}
    >
      <div className={`flex max-h-[85dvh] ${sheet ? "max-sm:h-full max-sm:max-h-none" : ""} flex-col overflow-hidden border-2 border-t-white border-l-white border-r-line-strong border-b-line-strong`}>
        <WindowTitleBar
          label={<h2 id={titleId} className="py-1">{title}</h2>}
          action={
            <button type="button" aria-label="Close dialog" autoFocus disabled={busy} onClick={onClose}
                    className="btn btn-secondary !min-h-8 !min-w-8 !p-0 !bg-background text-xl leading-none">
              ×
            </button>
          }
        />
        <div className={`min-h-0 overflow-y-auto overscroll-contain ${bodyClassName}`}>{children}</div>
        {footer && <div className="shrink-0 border-t border-line-strong bg-paper px-4 py-3 sm:px-5">{footer}</div>}
      </div>
    </dialog>
  );
}
