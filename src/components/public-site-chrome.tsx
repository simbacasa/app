"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

/** The admin workspace provides its own navigation and header. */
export function PublicSiteChrome({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  return pathname === "/admin" || pathname?.startsWith("/admin/") ? null : children;
}
