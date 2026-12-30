"use client";

import { useLayoutEffect, useState, useSyncExternalStore } from "react";
import { PixelIcon } from "@/components/brand/v2/analog";

import { PageLink as Link } from "@/components/v6/page-navigation-loading";
import { openedFromExplore, openedFromSaved, subscribeToExploreOrigin } from "@/lib/explore-origin";

export const backLinkClass = "action-text inline-flex min-h-11 items-center gap-1.5 text-petrol";

const noChange = () => () => {};

/**
 * `exploreReturn` goes back to the Explore page a post was opened from, with its
 * filters and scroll position. Give `exploreLabel` when `children` names another
 * place, so the words always say where the link leads. After a reload such a link
 * keeps `children` and `href`, so its words don't change in front of the reader.
 */
export function BackLink({ href, children = "Back", exploreReturn = false, exploreLabel }: {
  href: string;
  children?: string;
  exploreReturn?: boolean;
  exploreLabel?: string;
}) {
  const hydrating = useSyncExternalStore(noChange, () => false, () => true);
  const [reloaded] = useState(hydrating);
  const [fromExplore, setFromExplore] = useState(false);
  const [fromSaved, setFromSaved] = useState(false);
  // A layout effect, so the right words are there from the first paint.
  useLayoutEffect(() => {
    const read = () => {
      setFromExplore(openedFromExplore());
      setFromSaved(openedFromSaved());
    };
    read();
    return subscribeToExploreOrigin(read);
  }, []);
  const renamed = Boolean(exploreLabel) && fromExplore && !reloaded;
  return (
    <Link href={href} className={backLinkClass} onNavigate={event => {
      if (!exploreReturn || (exploreLabel && !renamed) || !openedFromExplore()) return;
      event.preventDefault();
      window.history.back();
    }}>
      <BackChevron />{exploreReturn && fromSaved && !reloaded ? "Back to Saved" : renamed ? exploreLabel : children}
    </Link>
  );
}

export function BackToSimbaCasa({ de = false }: { de?: boolean }) {
  return <div className="mb-3"><BackLink href="/?browse=1">{de ? "Zurück zu SimbaCasa" : "Back to SimbaCasa"}</BackLink></div>;
}

export function BackChevron() {
  return (
    <PixelIcon name="back" size={12} />
  );
}
