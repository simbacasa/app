"use client";

import { useLayoutEffect, useRef, type ReactNode } from "react";

export function OfferStickySidebar({ children, className }: { children: ReactNode; className: string }) {
  const sidebar = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const element = sidebar.current;
    if (!element) return;
    const viewport = element.closest("#app-scroll") ?? document.documentElement;
    const measure = () => {
      element.toggleAttribute("data-can-stick", element.offsetHeight + 32 <= viewport.clientHeight);
    };
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    observer.observe(viewport);
    measure();
    return () => observer.disconnect();
  }, []);

  return <div ref={sidebar} className={className}>{children}</div>;
}
