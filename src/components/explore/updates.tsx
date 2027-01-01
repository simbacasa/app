"use client";

import { createContext, useCallback, useContext, useMemo, useState, useTransition, type ComponentProps, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { resultCount, shortCount } from "./result-count";

type Navigate = (href: string, options?: { replace?: boolean }) => void;
type State = "loading" | "done" | undefined;

const Updates = createContext<{ state: State; navigate: Navigate } | null>(null);

/** Every filter on Explore goes through here, so the page can show that the results are changing. */
export function ExploreUpdates({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [updated, setUpdated] = useState(false);
  const navigate = useCallback<Navigate>((href, { replace = false } = {}) => startTransition(() => {
    setUpdated(true); // Shows together with the new results.
    router[replace ? "replace" : "push"](href, { scroll: false });
  }), [router]);
  const state: State = pending ? "loading" : updated ? "done" : undefined;
  const value = useMemo(() => ({ state, navigate }), [state, navigate]);
  return <Updates value={value}>{children}</Updates>;
}

/** Outside Explore, such as on the homepage, this simply opens the results. */
export function useExploreNavigate(): Navigate {
  const router = useRouter();
  const updates = useContext(Updates);
  return updates?.navigate ?? ((href, { replace = false } = {}) => router[replace ? "replace" : "push"](href, { scroll: false }));
}

export function ExploreLink({ href, ...props }: Omit<ComponentProps<typeof Link>, "href"> & { href: string }) {
  const navigate = useExploreNavigate();
  return <Link {...props} href={href} scroll={false} onNavigate={event => { event.preventDefault(); navigate(href); }} />;
}

/** The old results fade while new ones load, then the new ones fade in. */
export function ExploreResults({ children, locale }: { children: ReactNode; locale: "en" | "de" }) {
  const state = useContext(Updates)?.state;
  const loading = state === "loading";
  return (
    <div id="explore-results" data-state={state} aria-busy={loading} className="explore-results">
      <p role="status" className="sr-only">{loading && updating[locale]}</p>
      <div className="explore-results-body">{children}</div>
    </div>
  );
}

/**
 * How many posts the filters found, in the row above the results. Phones get
 * short words beside the view switch, also for no matches. "Updating…" takes
 * the number's place when loading lasts a moment, so it never covers a photo.
 */
export function ResultCount({ tab, count, close, inMap, ...options }: {
  tab: "homes" | "people"; count: number;
  /** Posts that come close, for when nothing fits exactly. */
  close: number;
  /** The title bar of the map or globe says it. Below 1024 px the globe has none. */
  inMap?: "city" | "globe";
} & NonNullable<Parameters<typeof resultCount>[2]>) {
  const state = useContext(Updates)?.state;
  const { locale = "en" } = options;
  return (
    <div data-state={state} className="explore-count">
      {count > 0 && <div className={`max-md:hidden ${inMap === "city" ? "md:sr-only" : inMap ? "lg:sr-only" : ""}`}>
        <p role="status" className="explore-lit font-retro text-xl text-petrol">{resultCount(tab, count, options)}</p>
      </div>}
      <p role="status" className="explore-found md:hidden">{shortCount(tab, count, close, locale)}</p>
      <p aria-hidden="true" className="explore-updating">{state === "loading" && updating[locale]}</p>
    </div>
  );
}

const updating = { en: "Updating…", de: "Wird aktualisiert …" };
