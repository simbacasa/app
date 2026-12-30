import { afterEach, beforeEach, expect, it, vi } from "vitest";

type Entry = { state: Record<string, unknown> | null; path: string };

/** A browser history with real, delayed steps. `pageSteps` are the ones Next.js gets to see. */
function browser(...paths: string[]) {
  const entries: Entry[] = paths.map(path => ({ state: { page: path }, path }));
  let index = entries.length - 1;
  const listeners: ((event: PopStateEvent) => void)[] = [];
  const pageSteps: string[] = [];
  const path = (url?: string | URL | null) => url ? new URL(url, "https://simbacasa.test").pathname : entries[index].path;
  function step(by: number) {
    setTimeout(() => {
      if (!entries[index + by]) return;
      index += by;
      let stopped = false;
      const event = { state: entries[index].state, stopImmediatePropagation() { stopped = true; } } as unknown as PopStateEvent;
      listeners.forEach(listener => listener(event));
      if (!stopped) pageSteps.push(entries[index].path);
    }, 10);
  }
  const history = {
    get state() { return entries[index].state; },
    pushState(state: Entry["state"], _unused: string, url?: string | null) { entries.splice(index + 1, Infinity, { state, path: path(url) }); index++; },
    replaceState(state: Entry["state"], _unused: string, url?: string | null) { entries[index] = { state, path: path(url) }; },
    back: () => step(-1),
    forward: () => step(1),
  };
  vi.stubGlobal("location", { get pathname() { return entries[index].path; }, get href() { return "https://simbacasa.test" + entries[index].path; } });
  vi.stubGlobal("window", { history, matchMedia: () => ({ matches: true }),
    addEventListener: (_name: string, listener: (event: PopStateEvent) => void) => listeners.push(listener) });
  return { history, pageSteps, here: () => entries[index].path, paths: () => entries.map(entry => entry.path) };
}

beforeEach(() => { vi.useFakeTimers(); vi.resetModules(); });
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

const settle = () => vi.advanceTimersByTimeAsync(100);

async function start(...paths: string[]) {
  const page = browser(...paths);
  const windows = await import("../window-history");
  windows.listenForGoingBack();
  function show({ refuse = false, busy = false, page = false } = {}) {
    const close = vi.fn(() => { if (!refuse) opened.remove(); });
    const opened = windows.openWindow({ page, busy: () => busy, close });
    return { close, opened };
  }
  return { ...page, ...windows, show };
}

it("closes the window and stays on the page", async () => {
  const { history, show, here, pageSteps } = await start("/explore", "/profile");
  const { close } = show();
  history.back();
  await settle();
  expect(close).toHaveBeenCalledOnce();
  expect(here()).toBe("/profile");
  expect(pageSteps).toEqual([]);
  history.back();
  await settle();
  expect(pageSteps).toEqual(["/explore"]);
});

it("closes only the window on top", async () => {
  const { history, show, here } = await start("/explore", "/profile");
  const first = show();
  const second = show();
  expect(second.opened.nested).toBe(true);
  history.back();
  await settle();
  expect(second.close).toHaveBeenCalledOnce();
  expect(first.close).not.toHaveBeenCalled();
  history.back();
  await settle();
  expect(first.close).toHaveBeenCalledOnce();
  expect(here()).toBe("/profile");
});

it("keeps guarding a window that is busy or asks first", async () => {
  const { history, show, here } = await start("/explore", "/profile");
  const saving = show({ busy: true });
  history.back();
  await settle();
  history.back();
  await settle();
  expect(saving.close).not.toHaveBeenCalled();
  expect(here()).toBe("/profile");

  saving.opened.remove();
  await settle();
  const asking = show({ refuse: true });
  history.back();
  await settle();
  asking.opened.resume();
  await settle();
  history.back();
  await settle();
  expect(asking.close).toHaveBeenCalledTimes(2);
  expect(here()).toBe("/profile");
});

it("leaves no trace when a window closes normally, even if a page opens at once", async () => {
  const { history, show, paths, here } = await start("/explore", "/profile");
  show().opened.remove();
  await Promise.resolve();
  history.pushState({}, "", "/my-posts");
  await settle();
  expect(paths()).toEqual(["/explore", "/profile", "/my-posts"]);
  expect(here()).toBe("/my-posts");
});

it("skips the entry left behind by a link inside a window", async () => {
  const { history, show, pageSteps } = await start("/explore", "/profile");
  const { opened } = show();
  history.pushState({}, "", "/verify");
  opened.remove();
  await settle();
  history.back();
  await settle();
  expect(pageSteps).toEqual(["/profile"]);
});

it("keeps a window's address for someone who follows a link in it and comes back", async () => {
  const { history, show, followLink, pageSteps, paths } = await start("/explore", "/");
  const { opened } = show();
  history.replaceState({ city: "Berlin" }, "", "/?globeCity=Berlin");
  followLink(() => history.pushState({}, "", "/listing/1"));
  await settle();
  opened.remove();
  await settle();
  expect(paths()).toEqual(["/explore", "/", "/listing/1"]);
  history.back();
  await settle();
  expect(pageSteps).toEqual(["/"]);
  expect(history.state).toEqual({ city: "Berlin" });
});

it("lets a window that is a page close without its own entry, until there is something to lose", async () => {
  const { history, show, leaveWindow, pageSteps, paths } = await start("/my-posts", "/listing/1/edit");
  const { opened, close } = show({ page: true });
  expect(paths()).toHaveLength(2);
  opened.hold();
  expect(paths()).toHaveLength(3);
  leaveWindow(() => history.back());
  await settle();
  expect(close).not.toHaveBeenCalled();
  expect(pageSteps).toEqual(["/my-posts"]);
});
