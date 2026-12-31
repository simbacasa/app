"use client";

import { useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type Ref } from "react";
import { onlyClose } from "@/lib/outside-tap";
import styles from "./retro-dropdown.module.css";

export type DropdownOption = { value: string; label: string };
export function DropdownOptions({ id, label, options, value, onSelect, onDismiss, panelRef, className = "", floating = false, optionIcon }: {
  id: string; label: string; options: DropdownOption[]; value?: string; onSelect: (value: string) => void; onDismiss: (restoreFocus: boolean) => void;
  panelRef?: Ref<HTMLDivElement>; className?: string; floating?: boolean; optionIcon?: string;
}) {
  function keys(event: KeyboardEvent<HTMLDivElement>) {
    const buttons = Array.from(event.currentTarget.querySelectorAll("button"));
    const index = buttons.indexOf(document.activeElement as HTMLButtonElement);
    const last = buttons.length - 1;
    if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); onDismiss(true); return; }
    if (event.key === "Tab") { requestAnimationFrame(() => onDismiss(false)); return; }
    const next = event.key === "ArrowDown" ? (index + 1) % buttons.length
      : event.key === "ArrowUp" ? (index <= 0 ? last : index - 1)
      : event.key === "Home" ? 0 : event.key === "End" ? last : null;
    if (next === null) return;
    event.preventDefault();
    buttons[next]?.focus();
  }

  return <div id={id} role="listbox" aria-label={label} ref={panelRef} className={`${styles.menu} ${className}`}
    popover={floating ? "manual" : undefined} onKeyDown={keys}>
    {options.map(option => <button key={option.value} type="button" role="option" aria-selected={value === option.value}
      tabIndex={-1} onClick={() => onSelect(option.value)}>
      {optionIcon && <img src={optionIcon} width={10} height={13} alt="" />}
      <span title={option.label}>{option.label}</span>
      {value === option.value && <svg viewBox="0 0 9 9" width="12" height="12" aria-hidden="true" fill="currentColor" shapeRendering="crispEdges">
        <path d="M7 1h2v2H7v2H5v2H3v2H1V7H0V5h2v2h1V5h2V3h2z" />
      </svg>}
    </button>)}
  </div>;
}

export function RetroDropdown({ label, value, options, onChange, id, className = "", showLabel = false, disabled = false, shortLabel }: {
  label: string; value: string; options: DropdownOption[]; onChange: (value: string) => void;
  id?: string; className?: string; showLabel?: boolean; disabled?: boolean; shortLabel?: string;
}) {
  const unique = useId();
  const menuId = `${unique}-choices`;
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const initialOption = useRef(0);
  const [open, setOpen] = useState(false);
  const selected = Math.max(0, options.findIndex(option => option.value === value));
  function dismiss(focus = true) {
    setOpen(false);
    if (focus) trigger.current?.focus({ preventScroll: true });
  }
  useLayoutEffect(() => {
    const button = trigger.current;
    const menu = panel.current;
    if (!open || !button || !menu) return;
    menu.showPopover?.();
    // Following a scrolling page lags behind on phones, so scrolling the page away closes the list.
    let byHand = false;
    const hand = () => { byHand = true; };
    function scrolled(event: Event) {
      if (event.target instanceof Node && menu?.contains(event.target)) return;
      if (byHand) setOpen(false);
      else position();
    }
    function position() {
      if (!button || !menu) return;
      const box = button.getBoundingClientRect();
      const viewport = window.visualViewport;
      const top = viewport?.offsetTop ?? 0;
      const bottom = top + (viewport?.height ?? innerHeight);
      const left = viewport?.offsetLeft ?? 0;
      const right = left + (viewport?.width ?? innerWidth);
      const width = Math.min(Math.max(144, box.width), right - left - 12);
      const below = bottom - box.bottom - 10;
      const above = box.top - top - 10;
      const upwards = below < 160 && above > below;
      menu.style.width = `${width}px`;
      menu.style.left = `${Math.max(left + 6, Math.min(box.left, right - width - 6))}px`;
      menu.style.maxHeight = `${Math.min(280, Math.max(0, upwards ? above : below))}px`;
      menu.style.top = `${upwards ? box.top - menu.offsetHeight - 4 : box.bottom + 4}px`;
    }
    function outside(event: PointerEvent) {
      if (!(event.target instanceof Node) || button?.contains(event.target) || menu?.contains(event.target)) return;
      onlyClose(event, button);
      setOpen(false);
    }
    position();
    menu.querySelectorAll("button")[initialOption.current]?.focus({ preventScroll: true });
    document.addEventListener("pointerdown", outside);
    window.addEventListener("scroll", scrolled, true);
    window.addEventListener("touchmove", hand, { passive: true });
    window.addEventListener("wheel", hand, { passive: true });
    window.addEventListener("resize", position);
    window.visualViewport?.addEventListener("resize", position);
    return () => {
      menu.hidePopover?.();
      document.removeEventListener("pointerdown", outside);
      window.removeEventListener("scroll", scrolled, true);
      window.removeEventListener("touchmove", hand);
      window.removeEventListener("wheel", hand);
      window.removeEventListener("resize", position);
      window.visualViewport?.removeEventListener("resize", position);
    };
  }, [open]);

  return <>
    <button ref={trigger} id={id} type="button" disabled={disabled} className={`${styles.trigger} ${className}`}
      aria-haspopup="listbox" aria-expanded={open} aria-controls={open ? menuId : undefined} aria-label={`${label}: ${options[selected]?.label ?? ""}`}
      onClick={() => {
        if (open) dismiss();
        else { initialOption.current = selected; setOpen(true); }
      }}
      onKeyDown={event => {
        if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
        event.preventDefault();
        initialOption.current = event.key === "ArrowDown" ? 0 : options.length - 1;
        setOpen(true);
      }}>
      <span className="min-w-0 truncate">
        {showLabel && (shortLabel
          ? <><span className="md:hidden">{shortLabel}: </span><span className="hidden md:inline">{label}: </span></>
          : `${label}: `)}
        {options[selected]?.label}
      </span>
      <svg aria-hidden="true" viewBox="0 0 9 6" width="12" height="8" fill="currentColor" shapeRendering="crispEdges"><path d="M0 0h9v2H7v2H5v2H4V4H2V2H0z" /></svg>
    </button>
    {open && <DropdownOptions id={menuId} label={label} options={options} value={value} floating panelRef={panel}
      onDismiss={dismiss}
      onSelect={next => { dismiss(); onChange(next); }} />}
  </>;
}
