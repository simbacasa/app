"use client";

import { PixelIcon } from "@/components/brand/v2/analog";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { pageScrollRegion } from "@/lib/app-scroll";
import { followKeyboard } from "@/lib/typing-room";
import { openWindow } from "@/lib/window-history";
import { BackChevron } from "./back-link";
import { LionSeal } from "./lion-seal";
import { WindowTitleBar } from "./window-title-bar";
import { Clipboard } from "./clipboard";

export function RetroDialog({
  title, onClose, children, footer, footerClassName = "", subheader, framed = false, compactFrame = false, centerCompact = false, compactTitleBar = false, compactFooter = false, bodyHeight, busy = false, bodyClassName = "px-4 py-4 sm:px-5", writing = false, page = false, keepsText = false, wide = false, lockScroll = false, fullscreen = false, closeLabel = "Close dialog", clipboard = false, softBackdrop = false, seafoam = false, titleIcon, titleAction, topAction = false, onBack, titleNote,
}: {
  /**
   * Fills a phone's screen. For steps with a text field and steps that need more than about 60% of that screen.
   * Shorter steps stay a small pop-up, so that they don't leave most of the screen empty.
   */
  writing?: boolean;
  /** The window is a page of its own, so closing it leaves the page. */
  page?: boolean;
  /** Closing doesn't lose the text, or the window asks about it itself. */
  keepsText?: boolean;
  wide?: boolean;
  lockScroll?: boolean;
  fullscreen?: boolean;
  closeLabel?: string;
  clipboard?: boolean;
  softBackdrop?: boolean;
  seafoam?: boolean;
  titleIcon?: ReactNode;
  titleAction?: ReactNode;
  /**
   * On a phone the footer's main button moves into the title bar and the rest of the footer goes.
   * Only for footers whose other buttons do the same as the X or onBack.
   */
  topAction?: boolean;
  /** Shows a back arrow instead of the icon, on phones with topAction. */
  onBack?: () => void;
  /** A quiet line under the title, on phones with topAction. */
  titleNote?: string;
  title: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  footerClassName?: string;
  subheader?: ReactNode;
  /** A stable, viewport-constrained window for multi-step forms. */
  framed?: boolean;
  compactFrame?: boolean;
  centerCompact?: boolean;
  compactTitleBar?: boolean;
  compactFooter?: boolean;
  bodyHeight?: string;
  busy?: boolean;
  bodyClassName?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [discarding, setDiscarding] = useState(false);
  /** What was in each text before someone changed it. */
  const texts = useRef(new Map<HTMLTextAreaElement, string>());

  function requestClose() {
    if (busy) return;
    const unsent = !keepsText && [...texts.current].some(([field, before]) => field.isConnected && field.value.trim() && field.value !== before);
    if (unsent) setDiscarding(true);
    else onClose();
  }

  const latest = useRef({ busy, requestClose });
  useEffect(() => { latest.current = { busy, requestClose }; });
  const history = useRef<ReturnType<typeof openWindow> | null>(null);
  useEffect(() => {
    const opened = openWindow({ page, busy: () => latest.current.busy, close: () => latest.current.requestClose() });
    history.current = opened;
    ref.current?.toggleAttribute("data-nested", opened.nested);
    return () => opened.remove();
  }, [page]);

  useEffect(() => {
    const dialog = ref.current;
    const opener = document.activeElement;
    const root = pageScrollRegion();
    const previousOverflow = root.style.overflow;
    const previousScroll = root.scrollTop;
    const viewport = window.visualViewport;
    function fitVisibleHeight() {
      if (!viewport || !dialog) return;
      dialog.style.setProperty("--dialog-viewport-height", `${viewport.height}px`);
      if (framed || clipboard || writing) {
        dialog.style.setProperty("--dialog-top", `${viewport.offsetTop}px`);
        dialog.style.setProperty("--dialog-bottom", `${Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop)}px`);
      }
    }
    if (lockScroll) root.style.overflow = "hidden";
    dialog?.showModal();
    if (lockScroll) root.scrollTop = previousScroll;
    fitVisibleHeight();
    viewport?.addEventListener("resize", fitVisibleHeight);
    if (framed || clipboard || writing) viewport?.addEventListener("scroll", fitVisibleHeight);
    return () => {
      dialog?.close();
      viewport?.removeEventListener("resize", fitVisibleHeight);
      if (framed || clipboard || writing) viewport?.removeEventListener("scroll", fitVisibleHeight);
      if (lockScroll) {
        root.style.overflow = previousOverflow;
        root.scrollTop = previousScroll;
      }
      // The browser can't return focus once the dialog has left the page.
      if (document.activeElement === document.body && opener instanceof HTMLElement && opener.isConnected) {
        opener.focus({ preventScroll: true });
      }
    };
  }, [clipboard, framed, lockScroll, writing]);

  useEffect(() => {
    if (writing && ref.current) return followKeyboard(ref.current);
  }, [writing]);

  return <>
    <dialog
      ref={ref}
      onFocus={(event) => {
        const field = event.target;
        if (field instanceof HTMLTextAreaElement && !texts.current.has(field)) texts.current.set(field, field.value);
      }}
      onInput={() => history.current?.hold()}
      onPointerDown={() => history.current?.resume()}
      data-writing-window={writing || undefined}
      data-top-action={topAction || undefined}
      data-back={onBack ? "" : undefined}
      aria-labelledby={clipboard ? undefined : titleId}
      aria-label={clipboard ? title : undefined}
      onCancel={(event) => {
        // File inputs also emit a bubbling cancel when their native picker closes.
        if (event.target !== event.currentTarget) return;
        event.preventDefault();
        requestClose();
      }}
      onClose={(event) => {
        // Android closes a window by itself when someone goes back twice.
        if (event.target !== event.currentTarget || event.currentTarget.open) return;
        event.currentTarget.showModal();
        requestClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) requestClose();
      }}
      // A dialog can be opened from centred or pixel-font controls. It must not inherit their text style.
      className={`text-left font-sans text-base font-normal whitespace-normal ${clipboard ? "rules-clipboard-dialog fixed inset-x-0 m-auto w-[calc(100%-1.5rem)] max-w-xl overflow-visible bg-transparent p-0 text-ink backdrop:bg-ink/50" : `member-window ${seafoam ? "special-window" : ""} fixed inset-0 m-auto ${framed ? compactFrame ? `retro-dialog-framed retro-dialog-content-sized ${centerCompact ? "retro-dialog-centered" : ""}` : "retro-dialog-framed" : ""} ${fullscreen ? "h-[var(--dialog-viewport-height,100dvh)] max-h-none w-full max-w-none" : `w-[calc(100%-1.5rem)] ${wide ? "max-w-2xl" : "max-w-lg"}`} overflow-hidden border border-petrol-deep bg-background p-0 text-ink shadow-[4px_4px_0_var(--color-petrol-deep)] ${softBackdrop ? "backdrop:bg-ink/30" : "backdrop:bg-ink/50"}`}`}
    >
      {clipboard ? (
        <Clipboard close={<>
          <WindowBackButton onClick={requestClose} className="absolute left-1 top-1 z-10" />
          <RetroWindowCloseButton label={closeLabel} onClose={requestClose} autoFocus
            className="rules-clipboard-close absolute right-1 top-1 z-10" />
        </>}>
          {children}
        </Clipboard>
      ) : <div className={`member-window-interior flex ${fullscreen || (framed && !compactFrame) ? "h-full" : "max-h-[min(85dvh,calc(var(--dialog-viewport-height,100dvh)-1.5rem))]"} flex-col overflow-hidden border-2 border-t-white border-l-white border-r-line-strong border-b-line-strong`}>
        <WindowTitleBar className={compactTitleBar ? "shrink-0 !py-0.5" : "shrink-0"} icon={<><WindowBackButton onClick={onBack ?? requestClose} disabled={busy} /><span className="window-title-icon contents">{titleIcon ?? <LionSeal size={28} />}</span></>}
          label={titleNote === undefined ? <h2 id={titleId} className="py-1">{title}</h2> : <div className="min-w-0">
            <h2 id={titleId} className="py-1">{title}</h2>
            <p role="status" className="window-title-note">{titleNote}</p>
          </div>}
          action={titleAction
            ? <div className="flex shrink-0 items-center gap-2">{titleAction}<RetroWindowCloseButton label={closeLabel} onClose={requestClose} disabled={busy} autoFocus /></div>
            : <RetroWindowCloseButton label={closeLabel} onClose={requestClose} disabled={busy} autoFocus />}
        />
        {subheader && <div data-dialog-subheader className="shrink-0 border-b border-line px-4 py-2 sm:px-6">{subheader}</div>}
        <div data-dialog-body className={`min-h-0 overflow-y-auto overscroll-contain ${framed && !compactFrame ? "flex-1" : ""} ${bodyClassName}`}>
          <div className={bodyHeight ? undefined : "contents"} style={bodyHeight ? { blockSize: bodyHeight } : undefined}>{children}</div>
        </div>
        {footer && <div data-dialog-footer className={`shrink-0 border-t border-line-strong bg-paper px-4 sm:px-5 ${compactFooter ? "py-2" : "py-3"} ${footerClassName}`}>{footer}</div>}
      </div>}
    </dialog>
    {discarding && <RetroDialog title="Discard your text?" onClose={() => setDiscarding(false)} compactFooter closeLabel="Keep writing"
      footer={<div className="flex flex-wrap items-center gap-2">
        <button className="btn btn-primary" type="button" onClick={() => setDiscarding(false)}>Keep writing</button>
        <button className="btn btn-secondary" type="button" onClick={() => { setDiscarding(false); onClose(); }}>Discard</button>
      </div>}>
      <p>What you’ve written isn’t saved yet.</p>
    </RetroDialog>}
  </>;
}

/** Only shows on phones, in a full-screen window that covers another one. */
function WindowBackButton({ onClick, disabled, className = "" }: { onClick: () => void; disabled?: boolean; className?: string }) {
  return <button type="button" aria-label="Back" disabled={disabled} onClick={onClick}
    className={`window-back btn btn-secondary size-[44px] shrink-0 !p-0 !min-h-11 !min-w-11 !rounded-none ${className}`}>
    <BackChevron />
  </button>;
}


export function RetroWindowCloseButton({ label, onClose, disabled, autoFocus, className = "" }: {
  label: string;
  onClose: () => void;
  disabled?: boolean;
  autoFocus?: boolean;
  className?: string;
}) {
  return (
    <button type="button" aria-label={label} autoFocus={autoFocus} disabled={disabled} onClick={onClose}
      className={`btn btn-secondary retro-window-close size-[44px] shrink-0 !p-0 !min-h-11 !min-w-11 !rounded-none ${className}`}>
      <PixelIcon name="close" size={16} className="shrink-0" />
    </button>
  );
}
