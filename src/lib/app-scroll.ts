/** Public pages scroll in the application shell. Standalone pages scroll normally. */
export function pageScrollRegion() {
  return document.querySelector(".app-taskbar")
    ? document.getElementById("app-scroll") ?? document.documentElement
    : document.documentElement;
}

export function scrollPageToTop() {
  pageScrollRegion().scrollTo({ top: 0 });
}
