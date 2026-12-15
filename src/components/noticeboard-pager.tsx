"use client";

import { Children, useEffect, useRef, useState, type ReactNode, type TouchEvent } from "react";

export function NoticeboardPager({ children, browse, label, locale = "en" }: {
  children: ReactNode;
  browse?: ReactNode;
  locale?: "en" | "de";
  label: string;
}) {
  const cards = Children.toArray(children);
  const [perPage, setPerPage] = useState(3);
  const [position, setPosition] = useState(0);
  const pages = Math.ceil(cards.length / perPage);
  const page = Math.min(Math.floor(position / perPage), Math.max(pages - 1, 0));
  const touch = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    const tablet = window.matchMedia("(min-width: 40rem)");
    const desktop = window.matchMedia("(min-width: 64rem)");
    const resize = () => setPerPage(desktop.matches ? 3 : tablet.matches ? 2 : 1);
    resize();
    tablet.addEventListener("change", resize);
    desktop.addEventListener("change", resize);
    return () => {
      tablet.removeEventListener("change", resize);
      desktop.removeEventListener("change", resize);
    };
  }, []);

  function move(delta: number) {
    setPosition(Math.min(Math.max(page + delta, 0), pages - 1) * perPage);
  }

  function startSwipe(event: TouchEvent) {
    const point = event.touches[0];
    // The photo gallery keeps its own swipe controls.
    touch.current = perPage === 1 && pages > 1 && event.touches.length === 1
      && !(event.target as Element).closest("[data-photo-gallery], button")
      ? { x: point.clientX, y: point.clientY } : null;
  }

  function endSwipe(event: TouchEvent) {
    const start = touch.current;
    touch.current = null;
    if (!start) return;
    const point = event.changedTouches[0];
    const x = point.clientX - start.x;
    const y = point.clientY - start.y;
    if (Math.abs(x) >= 48 && Math.abs(x) > Math.abs(y) * 1.5) move(x < 0 ? 1 : -1);
  }

  return (
    <div role="group" aria-label={label} className="[overflow-anchor:none]">
      {cards.length > 0 && <div className="noticeboard-grid mt-1 grid gap-4 sm:grid-cols-2 sm:gap-y-0 md:gap-x-8 lg:grid-cols-3 max-sm:[&>*:nth-child(n+2)]:hidden max-lg:[&>*:nth-child(n+3)]:hidden"
        onTouchStart={startSwipe} onTouchEnd={endSwipe} onTouchCancel={() => { touch.current = null; }}>
        {cards.slice(page * perPage, (page + 1) * perPage)}
      </div>}
      {(pages > 1 || browse) && <div className="mt-2 flex flex-wrap items-center justify-between gap-x-3">
        {pages > 1 && (
          <div className="flex items-center gap-2" role="group" aria-label={locale === "de" ? "Seitennavigation" : "Pagination"}>
            <PageArrow locale={locale} previous disabled={page === 0} onClick={() => move(-1)} />
            <span className="retro action-meta tabular-nums text-petrol" aria-live="polite">
              {String(page + 1).padStart(2, "0")} / {String(pages).padStart(2, "0")}
            </span>
            <PageArrow locale={locale} disabled={page + 1 === pages} onClick={() => move(1)} />
          </div>
        )}
        {browse}
      </div>}
    </div>
  );
}

function PageArrow({ previous = false, disabled, onClick, locale }: { previous?: boolean; locale: "en" | "de"; disabled: boolean; onClick: () => void }) {
  return <button type="button" className="group grid size-11 shrink-0 place-items-center text-petrol"
    aria-label={locale === "de" ? (previous ? "Vorherige Seite" : "Nächste Seite") : (previous ? "Previous page" : "Next page")} disabled={disabled} onClick={onClick}>
    <span aria-hidden="true"
      className="btn btn-secondary btn-everyday btn-welcome-share !min-h-0 !min-w-0 size-9 !rounded-none !p-0 group-disabled:opacity-40 group-disabled:shadow-none">
      {previous ? "‹" : "›"}
    </span>
  </button>;
}
