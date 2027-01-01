"use client";

import { createContext, useCallback, useContext, useMemo, useState, useTransition, type ComponentProps, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { resultCount } from "./result-count";

type Navigate = (href: string, options?: { replace?: boolean }) => void;
type State = "loading" | "done" | undefined;

const Updates = createContext<{ state: State; navigate: Navigate } | null>(null);
const resultsId = "explore-results";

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
    <div id={resultsId} tabIndex={-1} data-state={state} aria-busy={loading} className="explore-results">
      <p role="status" className="explore-updating max-md:hidden">{loading && <span>{updating[locale]}</span>}</p>
      <div className="explore-results-body">{children}</div>
    </div>
  );
}

/** Computers: the same number as plain text, in the row above the results. Phones have it on the button below. */
export function ResultCount({ tab, count, inMap = false, ...options }: {
  tab: "homes" | "people"; count: number;
  /** The map says it in its title bar. */
  inMap?: boolean;
} & NonNullable<Parameters<typeof resultCount>[2]>) {
  const state = useContext(Updates)?.state;
  return (
    <div data-state={state} className={`explore-count ${inMap ? "sr-only" : "max-md:hidden"}`}>
      <p role="status" className="explore-lit font-retro text-xl text-petrol">{resultCount(tab, count, options)}</p>
    </div>
  );
}

const updating = { en: "Updating…", de: "Wird aktualisiert …" };

/**
 * Phones: the filters fill most of the screen, so this says how many posts
 * they found and goes down to them. Nobody has to press it.
 */
export function ShowResults({ tab, count, close = 0, locale }: {
  tab: "homes" | "people"; count: number;
  /** Posts that come close, for when nothing fits exactly. */
  close?: number;
  locale: "en" | "de";
}) {
  const state = useContext(Updates)?.state;
  const de = locale === "de";
  const found = count > 0 || close > 0;
  // Short, so it fits on one line next to the post button.
  const homes = tab === "homes";
  const label = state === "loading" ? updating[locale]
    : count > 0 ? (de ? `${resultCount(tab, count, { locale })} ansehen`
      : homes ? `Show ${resultCount(tab, count)}` : `Show ${count} ${count === 1 ? "search" : "searches"}`)
    : close > 0 ? (de ? `${close} ähnliche Treffer` : `${close} close ${close === 1 ? "match" : "matches"}`)
    : homes ? (de ? "Keine Angebote" : "No homes found") : (de ? "Keine Gesuche" : "No searches found");

  function show() {
    const results = document.getElementById(resultsId);
    results?.focus({ preventScroll: true });
    results?.scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }

  const content = <span role="status">{label}</span>;
  return found
    ? <button type="button" data-state={state} onClick={show} className="explore-show btn btn-primary md:hidden">{content}</button>
    : <p data-state={state} className="explore-show md:hidden">{content}</p>;
}
