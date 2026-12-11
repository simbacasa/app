"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { pageScrollRegion } from "@/lib/app-scroll";
import { WindowTitleBar } from "./window-title-bar";

export function RetroDialog({
  title, onClose, children, footer, busy = false, bodyClassName = "px-4 py-4 sm:px-5", sheet = false, wide = false, lockScroll = false, fullscreen = false, closeLabel = "Close dialog",
}: {
  /** On a phone, fill the screen (forms); a centred window from sm up. */
  sheet?: boolean;
  wide?: boolean;
  lockScroll?: boolean;
  fullscreen?: boolean;
  closeLabel?: string;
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
    const root = pageScrollRegion();
    const previousOverflow = root.style.overflow;
    const viewport = window.visualViewport;
    function fitVisibleHeight() {
      if (viewport) dialog?.style.setProperty("--dialog-viewport-height", `${viewport.height}px`);
    }
    if (lockScroll) root.style.overflow = "hidden";
    fitVisibleHeight();
    viewport?.addEventListener("resize", fitVisibleHeight);
    return () => {
      dialog?.close();
      viewport?.removeEventListener("resize", fitVisibleHeight);
      if (lockScroll) root.style.overflow = previousOverflow;
    };
  }, [lockScroll]);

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
      className={`fixed inset-0 m-auto ${fullscreen ? "h-[var(--dialog-viewport-height,100dvh)] max-h-none w-full max-w-none" : `w-[calc(100%-1.5rem)] ${wide ? "max-w-2xl" : "max-w-lg"}`} ${sheet ? "max-sm:h-[var(--dialog-viewport-height,100dvh)] max-sm:max-h-none max-sm:w-full max-sm:max-w-none max-sm:border-0 max-sm:shadow-none" : ""} overflow-hidden border border-petrol-deep bg-background p-0 text-ink shadow-[4px_4px_0_var(--color-petrol-deep)] backdrop:bg-ink/50`}
    >
      <div className={`flex ${fullscreen ? "h-full" : "max-h-[min(85dvh,calc(var(--dialog-viewport-height,100dvh)-1.5rem))]"} ${sheet ? "max-sm:h-full max-sm:max-h-none" : ""} flex-col overflow-hidden border-2 border-t-white border-l-white border-r-line-strong border-b-line-strong`}>
        <WindowTitleBar
          label={<h2 id={titleId} className="py-1">{title}</h2>}
          action={
            <button type="button" aria-label={closeLabel} autoFocus disabled={busy} onClick={onClose}
                    className={`btn btn-secondary !p-0 !bg-background text-xl leading-none ${fullscreen ? "!min-h-11 !min-w-11" : "!min-h-8 !min-w-8"}`}>
              ×
            </button>
          }
        />
        <div data-dialog-body className={`min-h-0 overflow-y-auto overscroll-contain ${bodyClassName}`}>{children}</div>
        {footer && <div className="shrink-0 border-t border-line-strong bg-paper px-4 py-3 sm:px-5">{footer}</div>}
      </div>
    </dialog>
  );
}
