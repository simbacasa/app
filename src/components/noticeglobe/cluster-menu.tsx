"use client";

import { useEffect, useLayoutEffect, useRef, type RefObject } from "react";
import { DropdownOptions } from "@/components/retro-dropdown";
import { clusterDropdown } from "./cluster-layout";
import styles from "./noticeglobe.module.css";

/** The places behind a shared pin, on the homepage's globe and on Explore's. Keep `anchor` and `onClose` stable while it is open. */
export function ClusterMenu({ id, stage, stageWidth, anchor, label, options, onClose, onSelect }: {
  id: string;
  stage: RefObject<HTMLElement | null>;
  stageWidth: number;
  /** The pin, and where it was on the globe in case it is gone. */
  anchor: { x: number; y: number; trigger: HTMLElement };
  label: string;
  options: string[];
  onClose: () => void;
  onSelect: (index: number) => void;
}) {
  const panel = useRef<HTMLDivElement>(null);
  const count = options.length;
  useLayoutEffect(() => {
    const menu = panel.current;
    const globe = stage.current;
    if (!menu || !globe) return;
    const list = menu.querySelector<HTMLDivElement>('[role="listbox"]');
    const first = list?.querySelector("button");
    if (!list || !first) return;
    menu.showPopover?.();
    const viewport = window.visualViewport;
    const updateScroll = () => {
      const remaining = list.scrollHeight - list.clientHeight;
      const ratio = remaining > 0 ? Math.max(0, Math.min(1, list.scrollTop / remaining)) : 0;
      menu.dataset.moreBelow = String(remaining > 0 && list.scrollTop < remaining - 1);
      menu.style.setProperty("--cluster-scroll", String(ratio));
      menu.style.setProperty("--cluster-thumb", `${100 * list.clientHeight / Math.max(1, list.scrollHeight)}%`);
    };
    const position = (event?: Event) => {
      if (event?.target === list) return;
      const box = globe.getBoundingClientRect();
      const pin = anchor.trigger.isConnected ? anchor.trigger.getBoundingClientRect() : undefined;
      if (!box.width) return;
      const scrollArea = globe.closest("#app-scroll");
      const scrollBounds = scrollArea?.getBoundingClientRect();
      const viewportTop = viewport?.offsetTop ?? 0;
      const viewportLeft = viewport?.offsetLeft ?? 0;
      const header = scrollArea?.querySelector(":scope > header")?.getBoundingClientRect();
      const taskbar = document.querySelector(".app-taskbar")?.getBoundingClientRect();
      const point = pin
        ? { x: pin.left + pin.width / 2, y: pin.top + pin.height / 2 }
        : { x: box.left + anchor.x * box.width, y: box.top + anchor.y * box.height };
      const bounds = {
        left: Math.max(viewportLeft, box.left),
        right: Math.min(viewportLeft + (viewport?.width ?? window.innerWidth), box.right),
        top: Math.max(viewportTop, scrollBounds?.top ?? 0, header?.bottom ?? 0),
        bottom: Math.min(viewportTop + (viewport?.height ?? window.innerHeight),
          scrollBounds?.bottom ?? Infinity, taskbar && taskbar.height ? taskbar.top : Infinity),
      };
      if (pin && (pin.bottom <= bounds.top || pin.top >= bounds.bottom)) {
        onClose();
        return;
      }

      const availableWidth = Math.max(0, bounds.right - bounds.left - 12);
      menu.style.width = "max-content";
      menu.style.minWidth = `${Math.min(224, availableWidth)}px`;
      menu.style.maxWidth = `${Math.min(400, availableWidth)}px`;
      const row = first.getBoundingClientRect().height;
      menu.dataset.scrollable = String(clusterDropdown(point, bounds, menu.offsetWidth, row, count).overflow);
      const layout = clusterDropdown(point, bounds, menu.offsetWidth, row, count);
      menu.style.width = `${layout.width}px`;
      menu.dataset.placement = layout.top < point.y ? "above" : "below";
      menu.style.top = `${layout.top}px`;
      menu.style.left = `${layout.left}px`;
      menu.style.visibility = layout.height > 0 ? "" : "hidden";
      list.style.maxHeight = `${layout.height}px`;
      updateScroll();
    };
    position();
    void document.fonts.ready.then(() => { if (menu.isConnected) position(); });
    list.addEventListener("scroll", updateScroll);
    window.addEventListener("scroll", position, true);
    window.addEventListener("resize", position);
    viewport?.addEventListener("resize", position);
    viewport?.addEventListener("scroll", position);
    return () => {
      menu.hidePopover?.();
      list.removeEventListener("scroll", updateScroll);
      window.removeEventListener("scroll", position, true);
      window.removeEventListener("resize", position);
      viewport?.removeEventListener("resize", position);
      viewport?.removeEventListener("scroll", position);
    };
  }, [anchor, stageWidth, count, stage, onClose]);
  useEffect(() => {
    const dismissOutside = (event: Event) => {
      if (!(event.target instanceof Node)) return;
      if (!panel.current?.contains(event.target) && !anchor.trigger.contains(event.target)) onClose();
    };
    const dismissEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      event.stopPropagation();
      onClose();
      requestAnimationFrame(() => {
        (anchor.trigger.isConnected ? anchor.trigger : stage.current)?.focus({ preventScroll: true });
      });
    };
    document.addEventListener("pointerdown", dismissOutside);
    document.addEventListener("keydown", dismissEscape, true);
    return () => {
      document.removeEventListener("pointerdown", dismissOutside);
      document.removeEventListener("keydown", dismissEscape, true);
    };
  }, [anchor, stage, onClose]);
  useEffect(() => {
    const frame = requestAnimationFrame(() => panel.current?.querySelector("button")?.focus({ preventScroll: true }));
    return () => cancelAnimationFrame(frame);
  }, [anchor]);

  return <div ref={panel} popover="manual" className={styles.clusterDropdown}>
    <DropdownOptions id={id} label={label} className={styles.clusterOptions} optionIcon="/brand-lab/noticeglobe/pin-micro.png"
      options={options.map((option, index) => ({ value: String(index), label: option }))}
      onDismiss={restoreFocus => {
        onClose();
        if (restoreFocus) requestAnimationFrame(() => (anchor.trigger.isConnected ? anchor.trigger : stage.current)?.focus({ preventScroll: true }));
      }}
      onSelect={index => onSelect(Number(index))} />
    <span className={styles.clusterScrollbar} aria-hidden="true"><span /></span>
  </div>;
}
