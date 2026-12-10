"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { WindowTitleBar } from "./v6/window-title-bar";
import { RetroDialog } from "./v6/retro-dialog";
import { DateStamp } from "./brand/snapshot";

const galleryCopy = {
  en: {
    title: "Home photographs", previous: "Previous photo", next: "Next photo", close: "Close gallery",
    photo: (index: number, count: number) => `Photo ${index} of ${count}`,
    view: (index: number) => `View photo ${index}`, fullscreen: "Open full-screen gallery",
  },
  de: {
    title: "Fotos vom Zuhause", previous: "Vorheriges Foto", next: "Nächstes Foto", close: "Galerie schließen",
    photo: (index: number, count: number) => `Foto ${index} von ${count}`,
    view: (index: number) => `Foto ${index} ansehen`, fullscreen: "Galerie im Vollbild öffnen",
  },
};

type GalleryProps = {
  urls: string[];
  fullUrls?: string[];
  variant?: "detail" | "card" | "fullscreen";
  aspectClass?: string;
  className?: string;
  href?: string;
  listingTitle?: string;
  locale?: keyof typeof galleryCopy;
  sharedAt?: number;
  startIndex?: number;
  onPhotoChange?: (index: number) => void;
};

export function PhotoCarousel({
  urls, fullUrls, variant = "detail", aspectClass, className = "", href, listingTitle,
  locale = "en", sharedAt, startIndex = 0, onPhotoChange,
}: GalleryProps) {
  const count = urls.length;
  const [index, setIndex] = useState(startIndex);
  const [fullscreen, setFullscreen] = useState(false);
  const fullscreenIndex = useRef(startIndex);
  const track = useRef<HTMLDivElement>(null);
  const strip = useRef<HTMLDivElement>(null);
  const pointer = useRef<{ x: number; y: number; moved: boolean } | null>(null);
  const copy = galleryCopy[locale];
  const compact = variant === "card";
  const expanded = variant === "fullscreen";
  const formatIndex = (number: number) => String(number).padStart(2, "0");
  const counter = `${formatIndex(index + 1)} / ${formatIndex(count)}`;
  const ratio = aspectClass ?? "aspect-[3/2] sm:aspect-[16/9]";

  useEffect(() => {
    if (!startIndex) return;
    const frame = requestAnimationFrame(() => {
      const rail = track.current;
      if (rail) rail.scrollLeft = startIndex * rail.clientWidth;
    });
    return () => cancelAnimationFrame(frame);
  }, [startIndex]);

  useEffect(() => {
    const rail = strip.current;
    const active = rail?.querySelector<HTMLButtonElement>('[aria-current="true"]');
    if (!rail || !active) return;
    const item = active.getBoundingClientRect();
    const bounds = rail.getBoundingClientRect();
    if (item.left < bounds.left) rail.scrollLeft -= bounds.left - item.left;
    if (item.right > bounds.right) rail.scrollLeft += item.right - bounds.right;
  }, [index]);

  function show(next: number, smooth = true) {
    const rail = track.current;
    if (!rail) return;
    const target = Math.max(0, Math.min(count - 1, next));
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    rail.scrollTo({ left: target * rail.clientWidth, behavior: smooth && !reduceMotion ? "smooth" : "auto" });
  }

  function handleKeys(event: KeyboardEvent) {
    if (event.defaultPrevented || count < 2) return;
    const next = { ArrowLeft: index - 1, ArrowRight: index + 1, Home: 0, End: count - 1 }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    show(next);
  }

  if (!count) return null;
  return (
    <section aria-label={copy.title} className={`min-w-0 ${className}`} onKeyDown={handleKeys}>
      {!compact && !expanded && (
        <WindowTitleBar
          label={<span className="flex items-center gap-1.5 text-lg">
            <svg viewBox="0 0 16 16" aria-hidden="true" className="size-3.5 shrink-0" fill="none" stroke="currentColor">
              <path d="M1.5 2.5h13v11h-13zM2 11l4-4 3 3 2-2 3 3" />
              <path d="M10 5h2v2h-2z" fill="currentColor" stroke="none" />
            </svg>
            {copy.title}
          </span>}
          action={count > 1 ? <span aria-live="polite" className="retro shrink-0 text-lg leading-none">{counter}</span> : undefined}
        />
      )}
      <div className="relative min-w-0">
        <div ref={track} aria-label={copy.title}
             className="no-scrollbar flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain bg-[#EEE9DF]"
             onScroll={(event) => {
               const rail = event.currentTarget;
               if (!rail.clientWidth) return;
               const next = Math.max(0, Math.min(count - 1, Math.round(rail.scrollLeft / rail.clientWidth)));
               setIndex(next);
               onPhotoChange?.(next);
             }}
             onPointerDown={(event) => { pointer.current = { x: event.clientX, y: event.clientY, moved: false }; }}
             onPointerMove={(event) => {
               const origin = pointer.current;
               if (origin && Math.hypot(event.clientX - origin.x, event.clientY - origin.y) > 8) origin.moved = true;
             }}
             onPointerCancel={() => { if (pointer.current) pointer.current.moved = true; }}
             onClickCapture={(event) => {
               if (event.detail > 0 && pointer.current?.moved) {
                 event.preventDefault();
                 event.stopPropagation();
               }
             }}>
          {urls.map((url, i) => {
            const slide = `block w-full shrink-0 snap-center ${expanded ? "h-full" : ratio}`;
            const label = copy.photo(i + 1, count);
            const photo = (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={url} alt={label} loading={!compact && (i === 0 || i === startIndex) ? "eager" : "lazy"}
                draggable={false}
                className={expanded ? "block h-[calc(100dvh-7rem)] w-full bg-ink object-contain" : "block size-full object-cover"} />
            );

            if (compact && href) {
              return <Link key={`${i}-${url}`} href={href} tabIndex={i === index ? 0 : -1}
                aria-label={listingTitle ? `${listingTitle} · ${label}` : label} className={slide}>{photo}</Link>;
            }
            if (!compact && !expanded) {
              return <button key={`${i}-${url}`} type="button" className={`${slide} cursor-zoom-in`} tabIndex={i === index ? 0 : -1}
                aria-label={`${copy.fullscreen} · ${label}`}
                onClick={() => { fullscreenIndex.current = i; setFullscreen(true); }}>{photo}</button>;
            }
            return <div key={`${i}-${url}`} className={slide}>{photo}</div>;
          })}
        </div>
        {sharedAt != null && <DateStamp date={sharedAt} className="absolute right-3 bottom-3" />}
      </div>

      {count > 1 && (
        <div className={`flex min-w-0 items-center gap-1 border-t border-line bg-paper ${compact ? "pl-1 pr-2" : "px-1"}`}>
          {!compact && <Arrow label={copy.previous} previous disabled={index === 0} onClick={() => show(index - 1)} />}
          <div className="min-w-0 flex-1">
            <div ref={strip} className="no-scrollbar mx-auto flex w-fit max-w-full overflow-x-auto overscroll-x-contain">
              {urls.map((url, i) => (
                <button key={`${i}-${url}`} type="button" aria-label={copy.view(i + 1)}
                  aria-current={i === index ? "true" : undefined} onClick={() => show(i)}
                  className={`grid h-11 shrink-0 place-items-center focus-visible:outline focus-visible:outline-offset-[-3px] ${compact ? "min-w-8" : "min-w-11"}`}>
                  <span aria-hidden="true" className={`h-1.5 w-3 ${i === index ? "bg-petrol" : "bg-line-strong"}`} />
                </button>
              ))}
            </div>
          </div>
          {compact || expanded ? <span aria-live="polite" className="retro shrink-0 whitespace-nowrap text-sm text-ink-muted">{counter}</span> : null}
          {!compact && <Arrow label={copy.next} disabled={index === count - 1} onClick={() => show(index + 1)} />}
        </div>
      )}

      {fullscreen && (
        <RetroDialog title={copy.title} closeLabel={copy.close} fullscreen lockScroll bodyClassName="p-0"
          onClose={() => { show(fullscreenIndex.current, false); setFullscreen(false); }}>
          <PhotoCarousel urls={fullUrls ?? urls} variant="fullscreen" locale={locale}
            startIndex={fullscreenIndex.current} onPhotoChange={(next) => { fullscreenIndex.current = next; }} />
        </RetroDialog>
      )}
    </section>
  );
}

function Arrow({ label, previous = false, disabled, onClick }: {
  label: string; previous?: boolean; disabled: boolean; onClick: () => void;
}) {
  return (
    <button type="button" aria-label={label} disabled={disabled} onClick={onClick}
      className="btn btn-secondary min-h-11 min-w-11 shrink-0 px-2 text-xl leading-none disabled:opacity-40">
      <span aria-hidden="true">{previous ? "‹" : "›"}</span>
    </button>
  );
}
