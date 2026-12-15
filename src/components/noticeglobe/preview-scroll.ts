/** Keep the title and preview controls reachable when the card is taller than the viewport. */
export function previewScrollDelta(panel: { top: number; height: number }, top: number, bottom: number) {
  const margin = 14;
  const offset = Math.max(margin, (bottom - top - panel.height) / 2);
  return panel.top - (top + offset);
}

export function scrollToGlobePreview(panel: HTMLElement, reducedMotion: boolean) {
  const viewport = window.visualViewport;
  const top = viewport?.offsetTop ?? 0;
  const bottom = top + (viewport?.height ?? window.innerHeight);
  const taskbar = document.querySelector(".app-taskbar");
  const shell = panel.closest<HTMLElement>("#app-scroll");
  const scroller = shell && ["auto", "scroll"].includes(getComputedStyle(shell).overflowY) ? shell : null;
  const bounds = scroller?.getBoundingClientRect();
  const taskbarTop = taskbar?.getBoundingClientRect().top ?? bottom;
  const delta = previewScrollDelta(panel.getBoundingClientRect(), Math.max(top, bounds?.top ?? top),
    Math.min(bottom, bounds?.bottom ?? bottom, taskbarTop));
  (scroller ?? window).scrollBy({ top: delta, behavior: reducedMotion ? "instant" : "smooth" });
}
