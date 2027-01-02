"use client";

import { createContext, useContext, useState } from "react";

/**
 * Where cards lie on top of each other, the one on show loads its photo first and the "next" ones after it.
 * A photo further back has to "wait", so it doesn't take up the connection.
 */
export type PhotoTurn = "now" | "next" | "wait";
export const PhotoTurns = createContext<PhotoTurn | undefined>(undefined);

export function MissingListingPhotograph({ locale = "en", className = "" }: { locale?: "en" | "de"; className?: string }) {
  return <span className={`relative block bg-paper text-center text-xs text-ink-muted ${className}`}>
    <span className="absolute inset-0 grid place-content-center justify-items-center gap-2 p-2">
      <svg aria-hidden="true" viewBox="0 0 16 16" className="size-6 text-petrol/65" shapeRendering="crispEdges">
        <path fill="currentColor" d="M1 4h4V2h6v2h4v10H1zm1 1v8h12V5h-4V3H6v2zm3 2h2V6h3v1h1v4h-1v1H6v-1H5zm2 0v1H6v2h1v1h2v-1h1V8H9V7z" />
      </svg>
      {locale === "de" ? "Foto nicht verfügbar" : "Photo unavailable"}
    </span>
  </span>;
}

export function ListingPhotograph({ src, alt = "", className, loading = "lazy", locale = "en", position, later = false }: {
  /** Not the photo its gallery opens with. */
  later?: boolean;
  position?: string;
  src: string; alt?: string; className: string; loading?: "eager" | "lazy"; locale?: "en" | "de";
}) {
  const turn = useContext(PhotoTurns);
  const [loadedSource, setLoadedSource] = useState<string>();
  const [failedSource, setFailedSource] = useState<string>();
  if (failedSource === src) return <MissingListingPhotograph locale={locale} className={className} />;

  const waits = turn === "wait" && loadedSource !== src;

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img fetchPriority={turn ? turn === "now" && !later ? "high" : "low" : later ? "low" : undefined} src={waits ? undefined : src} alt={alt} loading={loading} draggable={false} style={position ? { objectPosition: position } : undefined}
         className={`${className} ${loadedSource === src ? "" : "opacity-0"}`}
         ref={(image) => {
           if (waits || !image?.complete) return;
           if (image.naturalWidth) setLoadedSource(src);
           else setFailedSource(src);
         }}
         onLoad={() => setLoadedSource(src)} onError={() => setFailedSource(src)} />
  );
}
