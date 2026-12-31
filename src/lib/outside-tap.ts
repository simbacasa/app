const filters = ".explore-location, .explore-when, .explore-budget, .explore-filters, .explore-sort";

/**
 * Explore: a tap beside an open menu closes it and does nothing else, so it
 * can't open the home underneath. Another filter still opens straight away.
 */
export function onlyClose(event: PointerEvent, menu: Element | null | undefined) {
  if (!menu?.closest(filters) || !(event.target instanceof Element)) return;
  if (event.target.closest(filters) && !(event.target instanceof HTMLDialogElement)) return;

  let timer = 0;
  function swallow(click: MouseEvent) {
    // The keyboard and screen readers press things without a tap before.
    if (click.detail === 0) return;
    click.preventDefault();
    click.stopPropagation();
    done();
  }
  // Not every tap ends in a click, and scrolling never does.
  function lifted() { timer = window.setTimeout(done, 400); }
  function done() {
    clearTimeout(timer);
    window.removeEventListener("click", swallow, true);
    window.removeEventListener("pointerup", lifted, true);
    window.removeEventListener("pointercancel", done, true);
    window.removeEventListener("pointerdown", done, true);
  }
  window.addEventListener("click", swallow, true);
  window.addEventListener("pointerup", lifted, true);
  window.addEventListener("pointercancel", done, true);
  window.addEventListener("pointerdown", done, true);
}
