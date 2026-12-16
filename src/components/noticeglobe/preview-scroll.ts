/** Keep the title reachable when the card is taller than the viewport. */
export function previewScrollDelta(panel: { top: number; height: number }, top: number, bottom: number) {
  const margin = 14;
  const offset = Math.max(margin, (bottom - top - panel.height) / 2);
  return panel.top - (top + offset);
}

export function scrollToGlobePreview(panel: HTMLElement, duration: number, pin?: { y: number }) {
  const viewport = window.visualViewport;
  const top = viewport?.offsetTop ?? 0;
  const bottom = top + (viewport?.height ?? window.innerHeight);
  const taskbar = document.querySelector(".app-taskbar");
  const shell = panel.closest<HTMLElement>("#app-scroll");
  const scroller = shell && ["auto", "scroll"].includes(getComputedStyle(shell).overflowY) ? shell : null;
  const bounds = scroller?.getBoundingClientRect();
  const taskbarTop = taskbar?.getBoundingClientRect().top ?? bottom;
  const visibleTop = Math.max(top, bounds?.top ?? top);
  const visibleBottom = Math.min(bottom, bounds?.bottom ?? bottom, taskbarTop);
  const delta = pin ? pin.y - (visibleTop + (visibleBottom - visibleTop) * .44)
    : previewScrollDelta(panel.getBoundingClientRect(), visibleTop, visibleBottom);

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
