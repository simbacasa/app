"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import type { ComponentProps } from "react";
import { pageScrollRegion } from "@/lib/app-scroll";
import { withMyPostsOrigin } from "@/lib/my-posts-navigation";
import { backLinkClass } from "./v6/back-link";

const scrollKey = (href: string) => "sc:my-posts-scroll:" + href;

/** `section` is the id of a part of My Posts to open at. */
export function MyPostsLink({ children, onClick, onNavigate, section, ...props }: Omit<ComponentProps<typeof Link>, "href"> & { section?: string }) {
  const pathname = usePathname();
  const router = useRouter();
  const target = section ? `/my-listings#${section}` : "/my-listings";
  return <Link {...props} onNavigate={onNavigate} href={withMyPostsOrigin(target, pathname)} onClick={event => {
    onClick?.(event);
    if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
    const origin = location.pathname + location.search + location.hash;
    try { sessionStorage.setItem(scrollKey(origin), String(pageScrollRegion().scrollTop)); } catch {}
    const destination = pathname === "/my-listings" ? origin : withMyPostsOrigin(target, origin);
    if (destination !== withMyPostsOrigin(target, pathname)) {
      event.preventDefault();
      let cancelled = false;
      onNavigate?.({ preventDefault: () => { cancelled = true; } });
      if (!cancelled) router.push(destination);
    }
  }}>{children}</Link>;
}

export function MyPostsBack({ href }: { href: string }) {
  const router = useRouter();
  return <Link href={href} className={backLinkClass} onNavigate={event => {
    const nav = (window as Window & { navigation?: { currentEntry?: { index: number }; entries(): { url?: string }[] } }).navigation;
    const index = nav?.currentEntry?.index;
    const previous = index === undefined ? undefined : nav?.entries()[index - 1]?.url;
    if (previous === new URL(href, window.location.origin).href) {
      event.preventDefault();
      router.back();
      return;
    }
    let position: string | null = null;
    try { position = sessionStorage.getItem(scrollKey(href)); } catch {}
    if (!position || Number(position) <= 0) return;
    const deadline = Date.now() + 1800;
    function restore() {
      if (Date.now() > deadline) return;
      if (location.pathname + location.search + location.hash === href) {
        const region = pageScrollRegion();
        region.scrollTop = Number(position);
        if (region.scrollTop >= Number(position) - 2) return;
      }
      requestAnimationFrame(restore);
    }
    requestAnimationFrame(restore);
  }}><span aria-hidden="true">‹</span> Back</Link>;
}
