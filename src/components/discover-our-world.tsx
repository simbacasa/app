"use client";

export function DiscoverOurWorld({ de }: { de: boolean }) {
  return <a href="#noticeglobe-heading" className="v6-link inline-flex min-h-11 items-center gap-1" onClick={event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    const target = document.getElementById("noticeglobe-heading");
    if (!target) return;
    event.preventDefault();
    target.focus({ preventScroll: true });
    target.scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
  }}>{de ? "Unsere Welt entdecken" : "Discover our world"} <span aria-hidden="true">↓</span></a>;
}
