"use client";

import { createContext, useContext, useEffect, useLayoutEffect, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";

const PastelContext = createContext(false);
const storageKey = "simbacasa:local-pastel-preview";

export function usePastelPreview() {
  return useContext(PastelContext);
}

/** Local, tab-scoped design review. The live member palette and HQ use the baseline. */
export function PastelPreview({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [pastel, setPastel] = useState(false);
  const isHq = pathname === "/admin" || pathname?.startsWith("/admin/");

  useEffect(() => {
    if (process.env.NODE_ENV !== "development" || isHq) return;
    const requested = new URLSearchParams(location.search).get("palette");
    if (requested === "pastel" || requested === "current") {
      setPastel(requested === "pastel");
      try { sessionStorage.setItem(storageKey, requested); } catch { /* The URL still selects the preview. */ }
    } else {
      try { setPastel(sessionStorage.getItem(storageKey) === "pastel"); } catch { /* Keep the baseline. */ }
    }
  }, [pathname, isHq]);

  const enabled = pastel && !isHq;
  useLayoutEffect(() => {
    if (enabled) document.body.dataset.memberPalette = "pastel";
    else delete document.body.dataset.memberPalette;
    return () => { delete document.body.dataset.memberPalette; };
  }, [enabled]);

  return <PastelContext.Provider value={enabled}>{children}</PastelContext.Provider>;
}
