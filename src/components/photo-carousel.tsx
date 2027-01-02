"use client";

import { PixelIcon } from "@/components/brand/v2/analog";

import { PageLink } from "./v6/page-navigation-loading";
import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode, type TouchEvent } from "react";
import { WindowTitleBar } from "./v6/window-title-bar";
import { RetroDialog } from "./v6/retro-dialog";
import { ListingPhotograph } from "./listing-photograph";
import { cardPhotoFrame } from "./v6/polaroid";
import { DateStamp } from "./brand/snapshot";

const galleryCopy = {
  en: {
    title: "Home photos", previous: "Previous photo", next: "Next photo", close: "Close gallery",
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
  /** Smaller copies the page already shows. They stand in until the big photo is there. */
  previews?: string[];
  variant?: "detail" | "card" | "fullscreen";
  aspectClass?: string;
  coverPosition?: string;
  className?: string;
  href?: string;
  listingTitle?: string;
  locale?: keyof typeof galleryCopy;
  sharedAt?: number;
  polaroid?: boolean;
  editorial?: boolean;
  startIndex?: number;
  onPhotoChange?: (index: number) => void;
};

export function PhotoCarousel({
  urls, fullUrls, previews, variant = "detail", aspectClass, coverPosition, className = "", href, listingTitle,
  locale = "en", sharedAt, polaroid = false, editorial = false, startIndex = 0, onPhotoChange,
}: GalleryProps) {
  const count = urls.length;
  const [index, setIndex] = useState(startIndex);
  const [fullscreen, setFullscreen] = useState(false);
  /** Someone is at this gallery, so the photos beside the one on show load too. iPhones would wait for the swipe. */
  const [near, setNear] = useState(variant !== "card");
  const fullscreenIndex = useRef(startIndex);
  const track = useRef<HTMLDivElement>(null);
  const strip = useRef<HTMLDivElement>(null);
  const pointer = useRef<{ x: number; y: number; scrollLeft: number; moved: boolean } | null>(null);
  const finger = useRef<{ x: number; y: number; scrollLeft: number } | null>(null);
  const copy = galleryCopy[locale];
  const compact = variant === "card";
  const longStrip = count > 8;
  const twoRowToolbar = longStrip;
  const expanded = variant === "fullscreen";
  const formatIndex = (number: number) => String(number).padStart(2, "0");
  const counter = `${formatIndex(index + 1)} / ${formatIndex(count)}`;
  const ratio = aspectClass ?? (variant === "card" ? "aspect-[4/3]" : "aspect-[3/2] sm:aspect-[16/9]");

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

  /** For the photos and for the arrows that lie on them. */
  const swipe = {
    onTouchStart({ touches: { 0: touch } }: TouchEvent) {
      finger.current = { x: touch.clientX, y: touch.clientY, scrollLeft: track.current?.scrollLeft ?? 0 };
    },
    onTouchEnd({ changedTouches: { 0: touch } }: TouchEvent) {
      // Photos that didn't follow the finger by themselves still turn after a swipe.
      const from = finger.current;
      finger.current = null;
      if (!from || Math.abs((track.current?.scrollLeft ?? 0) - from.scrollLeft) > 1) return;
      const across = touch.clientX - from.x;
      if (Math.abs(across) > 40 && Math.abs(across) > 1.5 * Math.abs(touch.clientY - from.y)) show(index - Math.sign(across));
    },
  };

  function handleKeys(event: KeyboardEvent) {
    if (event.defaultPrevented || count < 2) return;
    const next = { ArrowLeft: index - 1, ArrowRight: index + 1, Home: 0, End: count - 1 }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    show(next);
  }

  if (!count) return null;
  return (
    <section data-listing-artwork={compact && href ? true : undefined} data-photo-gallery={count > 1 ? "" : undefined} aria-label={copy.title} onPointerEnter={() => setNear(true)} className={`min-w-0 ${compact ? `${cardPhotoFrame} ${count > 1 ? "!pb-0" : "!pb-2"}` : ""} ${className}`} onKeyDown={handleKeys}>
      {!compact && !expanded && !editorial && (
        <WindowTitleBar
          label={<span className="text-lg">{copy.title}</span>}
          icon={<PixelIcon name="photo" size={14} className="shrink-0" />}
          action={count > 1 ? <span aria-live="polite" className="retro shrink-0 text-lg leading-none">{counter}</span> : undefined}
        />
      )}
      <div className={`relative min-w-0 ${polaroid && !compact ? cardPhotoFrame : ""}`}>
        <div ref={track} aria-label={copy.title} data-photo-rail
             className={`no-scrollbar flex snap-x snap-mandatory overflow-x-auto overflow-y-hidden overscroll-y-auto ${expanded ? "bg-ink" : editorial ? "bg-[#eae2d4]" : "bg-[#EEE9DF]"}`}
             onScroll={(event) => {
               const rail = event.currentTarget;
               if (!rail.clientWidth) return;
               const next = Math.max(0, Math.min(count - 1, Math.round(rail.scrollLeft / rail.clientWidth)));
               setIndex(next);
               onPhotoChange?.(next);
             }}
             {...swipe}
             onPointerDown={(event) => {
               if (event.button !== 0) return;
               pointer.current = { x: event.clientX, y: event.clientY, scrollLeft: event.currentTarget.scrollLeft, moved: false };
             }}
             onPointerMove={(event) => {
               const origin = pointer.current;
               if (!origin || event.pointerType !== "mouse" || !(event.buttons & 1)) return;
               const delta = event.clientX - origin.x;
               if (!origin.moved && (Math.abs(delta) < 8 || Math.abs(delta) <= Math.abs(event.clientY - origin.y))) return;
               if (count < 2) return;
               origin.moved = true;
               const rail = event.currentTarget;
               if (!rail.hasPointerCapture(event.pointerId)) rail.setPointerCapture(event.pointerId);
               rail.style.scrollSnapType = "none";
               rail.scrollLeft = origin.scrollLeft - delta;
             }}
             onLostPointerCapture={(event) => {
               const rail = event.currentTarget;
               if (!rail.style.scrollSnapType) return;
               const next = Math.round(rail.scrollLeft / rail.clientWidth);
               rail.style.removeProperty("scroll-snap-type");
               show(next);
             }}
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
              <ListingPhotograph src={url} later={i !== startIndex} position={!expanded && i === 0 ? coverPosition : undefined} alt={label} locale={locale} loading={(near && Math.abs(i - index) < 2) || (!compact && i === 0) ? "eager" : "lazy"}
                className={expanded ? "block h-[calc(100dvh-7rem)] w-full object-contain" : "block size-full object-cover"} />
            );

            if (compact && href) {
              return <PageLink key={`${i}-${url}`} href={href} prefetch={false} draggable={false} tabIndex={-1} data-listing-trigger
                aria-label={listingTitle ? `${listingTitle} · ${label}` : label} className={slide}>{photo}</PageLink>;
            }
            if (!compact && !expanded) {
              return <button key={`${i}-${url}`} type="button" className={`${slide} cursor-zoom-in`} tabIndex={i === index ? 0 : -1}
                aria-label={`${copy.fullscreen} · ${label}`}
                onClick={() => { fullscreenIndex.current = i; setFullscreen(true); }}>{photo}</button>;
            }
            return <div key={`${i}-${url}`} className={slide} style={previews?.[i] ? { background: `url("${previews[i]}") center / contain no-repeat` } : undefined}>{photo}</div>;
          })}
        </div>
        {editorial && <span aria-hidden="true" className="pointer-events-none absolute right-2 bottom-2 grid size-8 place-items-center border border-petrol bg-paper text-petrol">
          <PixelIcon name="zoom-in" size={20} />
        </span>}
        {sharedAt != null && <DateStamp date={sharedAt} className="absolute right-3 bottom-3" />}
      </div>

      {compact && count === 1 && <div aria-hidden="true" className="explore-single-photo-strip" />}

      {compact && count > 1 && (
        <div {...swipe} className="flex items-center justify-between gap-1">
          <Arrow compact label={copy.previous} previous disabled={index === 0} onClick={() => show(index - 1)} />
          <Squares count={count} index={index} label={copy.view} onChoose={show} />
          <span aria-live="polite" className="sr-only">{copy.photo(index + 1, count)}</span>
          <Arrow compact label={copy.next} disabled={index === count - 1} onClick={() => show(index + 1)} />
        </div>
      )}

      {!compact && count > 1 && (
        <div className={`grid min-w-0 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-0.5 ${polaroid || editorial ? "" : "border-t border-line/60 bg-paper"} px-0.5 ${twoRowToolbar ? "grid-rows-[auto_auto]" : ""}`}>
          <Arrow compact={editorial} label={copy.previous} previous disabled={index === 0} onClick={() => show(index - 1)} />
          <div className={`flex min-w-0 items-center justify-center gap-1 ${twoRowToolbar ? "col-span-3 col-start-1 row-start-2" : ""}`}>
            <div ref={strip} className={`no-scrollbar flex min-w-0 max-w-full overflow-x-auto overflow-y-hidden overscroll-y-auto ${twoRowToolbar ? "w-full justify-center" : "w-fit"}`}>
              {urls.map((url, i) => (
                <button key={`${i}-${url}`} type="button" aria-label={copy.view(i + 1)}
                  aria-current={i === index ? "true" : undefined} onClick={() => show(i)}
                  className={`grid h-11 min-w-0 place-items-center focus-visible:outline focus-visible:outline-offset-[-3px] ${twoRowToolbar ? "w-8 shrink" : "min-w-7 shrink-0"}`}>
                  <span aria-hidden="true" className={`h-1.5 w-3 max-w-[65%] ${i === index ? "bg-petrol" : "bg-line-strong"}`} />
                </button>
              ))}
            </div>
            {!twoRowToolbar && (expanded || editorial) && <span aria-live="polite" className="retro action-meta shrink-0 whitespace-nowrap text-ink-muted">{counter}</span>}
          </div>
          {twoRowToolbar && (expanded || editorial) && (
            <span aria-live="polite" className="retro action-meta col-start-2 row-start-1 justify-self-center text-ink-muted">{counter}</span>
          )}
          <div className="col-start-3 row-start-1">
            <Arrow compact={editorial} label={copy.next} disabled={index === count - 1} onClick={() => show(index + 1)} />
          </div>
        </div>
      )}

      {fullscreen && (
        <RetroDialog title={copy.title} closeLabel={copy.close} fullscreen lockScroll bodyClassName="p-0"
          onClose={() => { show(fullscreenIndex.current, false); setFullscreen(false); }}>
          <PhotoCarousel urls={fullUrls ?? urls} previews={fullUrls && urls} variant="fullscreen" locale={locale}
            startIndex={fullscreenIndex.current} onPhotoChange={(next) => { fullscreenIndex.current = next; }} />
        </RetroDialog>
      )}
    </section>
  );
}

/** So many squares show at once. With more photos the row moves along. */
const squaresShown = 7;

/** One square for every photo below a card's picture. A tap goes to that photo. The arrows and arrow keys do the same with a keyboard. */
function Squares({ count, index, label, onChoose }: {
  count: number; index: number; label: (index: number) => string; onChoose: (index: number) => void;
}) {
  const first = Math.max(0, Math.min(count - squaresShown, index - Math.floor(squaresShown / 2)));
  return (
    <div data-photo-squares style={{ "--squares": Math.min(count, squaresShown), "--first": first } as CSSProperties}>
      <div>
        {Array.from({ length: count }, (_, i) => (
          <button key={i} type="button" tabIndex={-1} aria-label={label(i + 1)} aria-current={i === index ? "true" : undefined}
            data-away={i < first || i >= first + squaresShown || undefined} onClick={() => onChoose(i)}><i /></button>
        ))}
      </div>
    </div>
  );
}

function Arrow({ label, previous = false, compact = false, disabled, onClick }: {
  label: string; previous?: boolean; compact?: boolean; disabled: boolean; onClick: () => void;
}) {
  return (
    <button type="button" aria-label={label} disabled={disabled} onClick={onClick}
      className={`min-h-11 min-w-11 shrink-0 px-1 text-xl leading-none disabled:opacity-40 ${compact ? "text-petrol hover:bg-petrol-tint" : "btn btn-secondary"}`}>
      <span aria-hidden="true">{previous ? "‹" : "›"}</span>
    </button>
  );
}
