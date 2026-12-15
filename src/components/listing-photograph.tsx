"use client";

import { useState } from "react";

export function ListingPhotograph({ src, alt = "", className, loading = "lazy", locale = "en", position }: {
  position?: string;
  src: string; alt?: string; className: string; loading?: "eager" | "lazy"; locale?: "en" | "de";
}) {
  const [loadedSource, setLoadedSource] = useState<string>();
  const [failedSource, setFailedSource] = useState<string>();
  const unavailable = locale === "de" ? "Foto nicht verfügbar" : "Photo unavailable";

  if (failedSource === src) {
    return (
      <span className={`relative bg-paper text-center text-xs text-ink-muted ${className}`}
            role="img" aria-label={alt ? `${alt} · ${unavailable}` : unavailable}>
        <span aria-hidden="true" className="absolute inset-0 grid place-items-center p-2">{unavailable}</span>
      </span>
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt={alt} loading={loading} draggable={false} style={position ? { objectPosition: position } : undefined}
         className={`${className} ${loadedSource === src ? "" : "opacity-0"}`}
         ref={(image) => {
           if (!image?.complete) return;
           if (image.naturalWidth) setLoadedSource(src);
           else setFailedSource(src);
         }}
         onLoad={() => setLoadedSource(src)} onError={() => setFailedSource(src)} />
  );
}
