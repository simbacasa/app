/**
 * Lets the back gesture of a phone close the window on top instead of leaving the page.
 *
 * While windows are open, the browser's history holds one extra entry for the
 * same address. Going back removes it and closes the top window. If a window is
 * still open afterwards, the entry returns. Next.js never hears about these
 * steps, because the page itself doesn't change.
 */
type OpenWindow = { path: string; busy: () => boolean; close: () => void };

const open: OpenWindow[] = [];

/** "gone": the person went back, and it isn't clear yet whether a window stays open. */
let entry: "none" | "here" | "gone" = "none";

/** Changes waiting for our own step through the history, which takes a moment. */
let waiting: (() => void)[] | null = null;
let stepTimeout: ReturnType<typeof setTimeout> | undefined;
let nativePush: History["pushState"] | null = null;

const marked = () => Boolean(window.history.state?.simbaWindow);

function unmark(state: unknown) {
  if (!state || typeof state !== "object" || !("simbaWindow" in state)) return state;
  const { simbaWindow: _simbaWindow, ...rest } = state;
  return rest;
}

function whenStill(change: () => void) {
  if (waiting) waiting.push(change);
  else change();
}

function finishStep() {
  clearTimeout(stepTimeout);
  const changes = waiting ?? [];
  waiting = null;
  changes.forEach(whenStill);
}

function step(direction: "back" | "forward") {
  waiting = [];
  // Navigation must never hang on a step the browser didn't take.
  stepTimeout = setTimeout(finishStep, 500);
  window.history[direction]();
}

/** Someone else's changes have to wait for our steps, or they would land on the wrong entry. */
function watchHistory() {
  if (nativePush) return;
  const push = nativePush = window.history.pushState.bind(window.history);
  const replace = window.history.replaceState.bind(window.history);
  window.history.pushState = (state, unused, url) => whenStill(() => {
    // The new page now lies on top of our entry.
    entry = "none";
    push(unmark(state), unused, url);
  });
  window.history.replaceState = (state, unused, url) => whenStill(() => {
    if (entry === "here" && new URL(url ?? "", location.href).pathname !== location.pathname) entry = "none";
    replace(entry === "here" ? { ...state, simbaWindow: true } : unmark(state), unused, url);
  });
}

/** Adds the entry, or brings it back when a window stayed open after going back. */
function hold() {
  if (!window.matchMedia("(pointer: coarse)").matches) return;
  watchHistory();
  whenStill(() => {
    if (open.length === 0 || entry === "here") return;
    if (entry === "gone") step("forward");
    else nativePush?.({ ...window.history.state, simbaWindow: true }, "");
    entry = "here";
  });
}

/**
 * Registers a window. One that is a page of its own needs no entry at first,
 * because going back already leaves it. It gets one with `hold` once there is something to lose.
 */
export function openWindow({ page, busy, close }: { page: boolean; busy: () => boolean; close: () => void }) {
  const current: OpenWindow = { path: location.pathname, busy, close };
  const nested = open.length > 0;
  open.push(current);
  // After a reload our entry is still there.
  if (entry === "none" && !waiting && marked()) {
    watchHistory();
    entry = "here";
  } else if (!page || entry === "gone") hold();

  return {
    nested,
    hold,
    /** Someone went back and the window is still in use. */
    resume() { if (entry === "gone") hold(); },
    remove() {
      open.splice(open.indexOf(current), 1);
      // Another window often follows straight away.
      queueMicrotask(() => {
        if (open.length > 0) { if (entry === "gone") hold(); return; }
        whenStill(() => {
          if (open.length > 0) return;
          if (entry === "here") step("back");
          entry = "none";
        });
      });
    },
  };
}

/** For a window that is a page of its own: `navigate` starts from the page's entry instead of ours. */
export function leaveWindow(navigate: () => void) {
  whenStill(() => {
    if (entry === "here") step("back");
    entry = "none";
    whenStill(navigate);
  });
}

/** For a link inside a window that opens again when someone comes back: the page's own entry takes over the current address. */
export function followLink(navigate: () => void) {
  whenStill(() => {
    if (entry !== "here") { navigate(); return; }
    const { href } = location;
    const state = unmark(window.history.state);
    step("back");
    entry = "none";
    whenStill(() => {
      window.history.replaceState(state, "", href);
      navigate();
    });
  });
}

function onPop(event: PopStateEvent) {
  if (waiting) {
    event.stopImmediatePropagation();
    finishStep();
  } else if (entry === "here") {
    const top = open.at(-1);
    entry = "none";
    // Someone can also jump back several pages at once.
    if (!top || location.pathname !== top.path) return;
    event.stopImmediatePropagation();
    entry = "gone";
    if (top.busy()) hold();
    else top.close();
  } else if (event.state?.simbaWindow) {
    // Left behind by a link inside a window. There is nothing to see here.
    event.stopImmediatePropagation();
    window.history.back();
  }
}

/** Has to run before Next.js starts listening. Browsers don't agree on whether `capture` goes first here. */
export function listenForGoingBack() {
  window.addEventListener("popstate", onPop, { capture: true });
}
