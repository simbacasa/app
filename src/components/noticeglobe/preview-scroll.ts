export function previewScrollDelta(panelTop: number, visibleTop: number, margin: number) {
  return panelTop - visibleTop - margin;
}

type PreviewBounds = { top: number; bottom: number };

export function desktopPreviewScrollDelta(panel: PreviewBounds, visible: PreviewBounds, topMargin: number) {
  // A taller panel starts at the top and remains in the normal page scroll.
  const toTop = panel.top - visible.top;
  if (panel.bottom - panel.top > visible.bottom - visible.top) return Math.max(0, toTop - topMargin);
  return toTop < 0 ? toTop : Math.max(0, panel.bottom - visible.bottom);
}

export function scrollToGlobePreview(panel: HTMLElement, duration: number, pin?: { y: number }) {
  return scrollPreview(panel, duration, (element, { top, bottom }) => pin
    ? pin.y - (top + (bottom - top) * .44)
    : previewScrollDelta(element.top, top, parseFloat(getComputedStyle(panel).scrollMarginTop) || 12));
}

export function fitDesktopGlobePreview(panel: HTMLElement, duration: number) {
  const { scrollMarginTop, scrollMarginBottom } = getComputedStyle(panel);
  return scrollPreview(panel, duration, (element, { top, bottom }) => desktopPreviewScrollDelta(
    element, { top, bottom: bottom - parseFloat(scrollMarginBottom) }, parseFloat(scrollMarginTop),
  ));
}

function scrollPreview(panel: HTMLElement, duration: number, offset: (panel: DOMRect, visible: PreviewBounds) => number) {
  const viewport = window.visualViewport;
  const top = viewport?.offsetTop ?? 0;
  const bottom = top + (viewport?.height ?? window.innerHeight);
  const taskbar = panel.closest(".app-shell")?.querySelector(".app-taskbar")?.getBoundingClientRect();
  const shell = panel.closest<HTMLElement>("#app-scroll");
  const scroller = shell && ["auto", "scroll"].includes(getComputedStyle(shell).overflowY) ? shell : null;
  const bounds = scroller?.getBoundingClientRect();
  const delta = offset(panel.getBoundingClientRect(), {
    top: Math.max(top, bounds?.top ?? top),
    bottom: Math.min(bottom, bounds?.bottom ?? bottom, taskbar?.height ? taskbar.top : bottom),
  });

  const scrollbox = scroller ?? document.scrollingElement;
  const start = scrollbox?.scrollTop ?? window.scrollY;
  const limit = scrollbox ? scrollbox.scrollHeight - scrollbox.clientHeight : start + delta;
  const target = Math.max(0, Math.min(limit, start + delta));
  const move = (position: number) => (scroller ?? window).scrollTo({ top: position, behavior: "instant" });
  if (!duration || Math.abs(target - start) < 1) {
    if (Math.abs(target - start) >= 1) move(target);
    return;
  }

  const began = performance.now();
  let frame = 0;
  function cancel() {
    cancelAnimationFrame(frame);
    window.removeEventListener("wheel", cancel);
    window.removeEventListener("touchstart", cancel);
    window.removeEventListener("pointerdown", cancel);
    window.removeEventListener("keydown", cancelForKey);
  }
  function cancelForKey(event: KeyboardEvent) {
    if (["ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End", " "].includes(event.key)) cancel();
  }
  function tick(now: number) {
    const progress = Math.min(1, (now - began) / duration);
    const eased = 1 - (1 - progress) ** 3;
    move(start + (target - start) * eased);
    if (progress < 1) frame = requestAnimationFrame(tick);
    else cancel();
  }
  window.addEventListener("wheel", cancel, { passive: true });
  window.addEventListener("touchstart", cancel, { passive: true });
  window.addEventListener("pointerdown", cancel, { passive: true });
  window.addEventListener("keydown", cancelForKey);
  frame = requestAnimationFrame(tick);
  return cancel;
}
