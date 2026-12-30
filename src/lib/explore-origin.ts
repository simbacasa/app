/** The Explore page a post was opened from, kept on the post's own history entry. */
const listeners = new Set<() => void>();

export function openedFromExplore() {
  const origin: unknown = window.history.state?.simbaExploreOrigin;
  return typeof origin === "string" && origin.startsWith("/explore?");
}

/** Their own saved list, which is a tab on Explore. */
export function openedFromSaved() {
  return openedFromExplore() && new URL(window.history.state.simbaExploreOrigin, window.location.origin).searchParams.get("tab") === "saved";
}

export function noteExploreOrigin(origin: string | null) {
  window.history.replaceState({ ...window.history.state, simbaExploreOrigin: origin }, "");
  listeners.forEach(listener => listener());
}

export function subscribeToExploreOrigin(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
