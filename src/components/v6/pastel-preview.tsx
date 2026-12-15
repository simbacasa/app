"use client";

import { createContext, useContext, useEffect, useLayoutEffect, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";

const PastelContext = createContext(false);
const palettes = ["current", "pastel", "title-a", "title-b", "title-c"] as const;
type Palette = (typeof palettes)[number];

function isPalette(value: string | null): value is Palette {
  return palettes.some(palette => palette === value);
}

const storageKey = "simbacasa:local-pastel-preview";

export function usePastelPreview() {
  return useContext(PastelContext);
}

/** Local, tab-scoped design review. The live member palette and HQ use the baseline. */
export function PastelPreview({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [palette, setPalette] = useState<Palette>("current");
  const isHq = pathname === "/admin" || pathname?.startsWith("/admin/");

  useEffect(() => {
    if (process.env.NODE_ENV !== "development" || isHq) return;
    const requested = new URLSearchParams(location.search).get("palette");
    if (isPalette(requested)) {
      setPalette(requested);
      try { sessionStorage.setItem(storageKey, requested); } catch { /* The URL still selects the preview. */ }
    } else {
      try {
        const saved = sessionStorage.getItem(storageKey);
        setPalette(isPalette(saved) ? saved : "current");
      } catch { /* Keep the baseline. */ }
    }
  }, [pathname, isHq]);

  const enabled = process.env.NODE_ENV === "development" && !isHq && palette !== "current";
  useLayoutEffect(() => {
    if (enabled) document.body.dataset.memberPalette = palette;
    else delete document.body.dataset.memberPalette;
    return () => { delete document.body.dataset.memberPalette; };
  }, [enabled, palette]);

  return <PastelContext.Provider value={enabled && palette === "pastel"}>{children}</PastelContext.Provider>;
}
