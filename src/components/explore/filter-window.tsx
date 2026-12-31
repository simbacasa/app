"use client";

import { useEffect, useLayoutEffect, useRef, useSyncExternalStore, type ComponentProps, type ReactNode } from "react";
import { RetroDialog } from "@/components/v6/retro-dialog";
import { onlyClose } from "@/lib/outside-tap";

const computer = "(min-width: 1024px)";
function subscribe(changed: () => void) {
  const query = matchMedia(computer);
  query.addEventListener("change", changed);
  return () => query.removeEventListener("change", changed);
}

/** Whether filters open below their field, as on computers, or in a window. */
export function useOpensBelow() {
  return useSyncExternalStore(subscribe, () => matchMedia(computer).matches, () => false);
}

/**
 * On computers a filter opens right below its field, the way the place does.
 * Smaller screens get a window. Goes inside the element that holds the field.
 */
export function FilterWindow({ wide = false, ...dialog }: {
  title: string; onClose: () => void; footer: ReactNode; children: ReactNode;
  /** Room for something beside the choices, below the field only. */
  wide?: boolean;
} & Pick<ComponentProps<typeof RetroDialog>, "framed" | "compactFrame" | "centerCompact">) {
  return useOpensBelow()
    ? <Panel wide={wide} title={dialog.title} onClose={dialog.onClose} footer={dialog.footer}>{dialog.children}</Panel>
    : <RetroDialog {...dialog} lockScroll />;
}

function Panel({ title, onClose, footer, children, wide }: {
  title: string; onClose: () => void; footer: ReactNode; children: ReactNode; wide: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  useEffect(() => { close.current = onClose; });

  useLayoutEffect(() => {
    const panel = ref.current;
    const box = panel?.parentElement;
    if (!panel || !box) return;
    const field = box.querySelector("button");
    (panel.querySelector<HTMLElement>("input:checked") ?? panel.querySelector<HTMLElement>("input:not(:disabled)") ?? panel)
      .focus({ preventScroll: true });

    function outside(event: PointerEvent) {
      if (!(event.target instanceof Node) || box?.contains(event.target)) return;
      onlyClose(event, box);
      close.current();
    }
    function left(event: FocusEvent) {
      if (event.relatedTarget instanceof Node && !box?.contains(event.relatedTarget)) close.current();
    }
    function escape(event: KeyboardEvent) {
      // An open list inside takes the first Escape for itself.
      if (event.key === "Escape" && !event.defaultPrevented) close.current();
    }
    // The calendar can reach below the screen, so bring all of it into view.
    const size = new ResizeObserver(() => panel.scrollIntoView({
      block: "nearest", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
    }));
    size.observe(panel);
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    box.addEventListener("focusout", left);
    return () => {
      size.disconnect();
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
      box.removeEventListener("focusout", left);
      // Unless something else was chosen, the keyboard goes back to the field.
      if (panel.contains(document.activeElement) || document.activeElement === document.body) field?.focus({ preventScroll: true });
    };
  }, []);

  return <div ref={ref} role="dialog" aria-label={title} tabIndex={-1} data-wide={wide || undefined} className="explore-filter-panel">
    {children}
    <div className="explore-filter-panel-actions">{footer}</div>
  </div>;
}

/** The same arrow as on the place and the sorting, where the filter opens below. */
export function FilterArrow() {
  return <svg aria-hidden="true" viewBox="0 0 9 6" width="12" height="8" fill="currentColor" shapeRendering="crispEdges" className="ml-auto shrink-0 max-lg:hidden">
    <path d="M0 0h9v2H7v2H5v2H4V4H2V2H0z" />
  </svg>;
}
