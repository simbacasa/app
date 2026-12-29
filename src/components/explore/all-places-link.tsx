"use client";

import type { ComponentProps } from "react";
import Link from "next/link";
import { rememberExplorePlace } from "@/lib/explore-place";
import { ExploreLink } from "./updates";

type Props = Omit<ComponentProps<typeof Link>, "href" | "onClick"> & { href: string };

/** Says "all", so it also forgets the place chosen last time. */
export function AllPlacesLink(props: Props) {
  return <Link {...props} onClick={() => rememberExplorePlace()} />;
}

/** The same on Explore itself, where the results fade while they change. */
export function ExploreAllPlacesLink(props: Props) {
  return <ExploreLink {...props} onClick={() => rememberExplorePlace()} />;
}
