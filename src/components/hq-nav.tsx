"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useRef } from "react";

export type HqNavSection = { name: string; pages: { label: string; href: string; waiting: number }[] };

/** Which page of the menu we are on. A few pages belong to another one, such as invoices to Memberships. */
function isCurrent(href: string, pathname: string, params: URLSearchParams) {
  const [path, query] = href.split("?");
  if (path === "/admin/membership" && pathname === "/admin" && params.get("view") === "declarations") return true;
  if (path !== pathname) return false;
  if (path === "/admin") return (params.get("view") ?? "") === (new URLSearchParams(query).get("view") ?? "");
  return !query || (params.get("tab") ?? "offers") === new URLSearchParams(query).get("tab");
}

export function HqWaiting({ count }: { count: number }) {
  return count > 0 && <span className="inline-block min-w-6 bg-gold px-1.5 text-center font-retro text-lg leading-6 text-petrol-deep">
    {count}<span className="sr-only"> waiting</span></span>;
}

function HqNavLinks({ sections, onLeave }: { sections: HqNavSection[]; onLeave?: () => void }) {
  const pathname = usePathname();
  const params = useSearchParams();
  return <nav aria-label="HQ">
    {sections.map(({ name, pages }) => <div key={name || "start"} className="mb-3">
      {name && <p className="px-3 pb-0.5 text-xs font-medium text-background/80">{name}</p>}
      {pages.map(({ label, href, waiting }) => {
        const current = isCurrent(href, pathname, params);
        return <Link key={href} href={href} onClick={onLeave} aria-current={current ? "page" : undefined}
          className={`flex min-h-11 items-center justify-between gap-2 px-3 font-retro text-lg leading-none focus-visible:outline-offset-[-3px] lg:min-h-8 ${current ? "bg-background text-petrol" : "hover:bg-background/15"}`}>
          {label}<HqWaiting count={waiting} />
        </Link>;
      })}
    </div>)}
  </nav>;
}

export function HqNav({ sections }: { sections: HqNavSection[] }) {
  const menu = useRef<HTMLDetailsElement>(null);
  const waiting = sections.reduce((sum, { pages }) => sum + pages.reduce((total, page) => total + page.waiting, 0), 0);
  return <>
    <aside className="on-petrol hidden min-h-[calc(100dvh-4rem)] bg-petrol text-background lg:block">
      <div className="sticky top-0 max-h-dvh overflow-y-auto px-2 py-3"><HqNavLinks sections={sections} /></div>
    </aside>
    <details ref={menu} className="on-petrol bg-petrol p-3 text-background lg:hidden">
      <summary className="cursor-pointer font-retro text-xl">Menu <HqWaiting count={waiting} /></summary>
      <div className="mt-2"><HqNavLinks sections={sections} onLeave={() => { if (menu.current) menu.current.open = false; }} /></div>
    </details>
  </>;
}
