"use client";

import { useState } from "react";
import { preload } from "react-dom";

// The supplied artwork, unchanged apart from its flat background being marked transparent.
// The animation plays once and ends on the poster image.
const ANIMATION = "/onboarding/motivation-explorer.png";
const POSTER = "/onboarding/motivation-explorer-poster.png";

/** Fetches the artwork one step early, so it is ready when the question opens. */
export function preloadMotivationExplorer() {
  preload(ANIMATION, { as: "image", media: "(prefers-reduced-motion: no-preference)" });
  preload(POSTER, { as: "image", media: "(prefers-reduced-motion: reduce)" });
}

export function MotivationExplorer() {
  const [still, setStill] = useState(false);
  return <picture className="mx-auto block w-full max-w-[22rem]">
    {!still && <source media="(prefers-reduced-motion: no-preference)" srcSet={ANIMATION} />}
    {/* Use the original APNG and its poster without image transformation. */}
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img src={POSTER} alt="" width={352} height={164} onError={() => setStill(true)}
      className="block h-auto w-full [image-rendering:pixelated]" />
  </picture>;
}
