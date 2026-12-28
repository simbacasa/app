"use client";

import Link from "next/link";
import type { ComponentProps } from "react";
import type { useRouter } from "next/navigation";
import { leaveWindow } from "@/lib/window-history";

let openedEditor: { editor: string; source: string } | null = null;

export function PostEditLink({ href, ...props }: Omit<ComponentProps<typeof Link>, "href" | "onNavigate"> & { href: string }) {
  return <Link {...props} href={href} onNavigate={() => {
    openedEditor = { editor: new URL(href, location.origin).pathname, source: location.pathname };
  }} />;
}

export function returnFromPostEditor(router: ReturnType<typeof useRouter>, href: string, saved = false) {
  const target = new URL(href, location.origin);
  const usesHistory = openedEditor?.editor === location.pathname && openedEditor.source === target.pathname;
  openedEditor = null;

  leaveWindow(() => {
    if (usesHistory) router.back();
    else router.replace(href, { scroll: false });
    if (saved) router.refresh();
  });
}
