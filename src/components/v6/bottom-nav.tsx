"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

/**
 * Signed-in phones: Explore, Post, My posts, Profile (spec D12), always within
 * thumb reach. The logo in the masthead goes home.
 * Maps to existing routes. Hidden from lg up, where the header has room.
 */
const ITEMS: { href: string; label: string; icon: React.ReactNode; match: (p: string) => boolean }[] = [
  { href: "/search", label: "Explore", match: (p) => p.startsWith("/search") || p.startsWith("/listing"),
    icon: <><circle cx="11" cy="11" r="6" /><path d="M20 20l-4.6-4.6" /></> },
  { href: "/post", label: "Post", match: (p) => p === "/post" || p === "/new" || p.startsWith("/requests/new"),
    icon: <path d="M12 5v14M5 12h14" /> },
  { href: "/my-listings", label: "My posts", match: (p) => p.startsWith("/my-listings") || /^\/requests\/\d/.test(p) || p.startsWith("/introductions"),
    icon: <><rect x="5" y="4" width="14" height="16" rx="1.5" /><path d="M8.5 9h7M8.5 12.5h7M8.5 16h4" /></> },
  { href: "/profile", label: "Profile", match: (p) => p.startsWith("/profile") || p.startsWith("/members"),
    icon: <><circle cx="12" cy="9" r="3.4" /><path d="M5.5 19.5c.9-3.3 3.4-5 6.5-5s5.6 1.7 6.5 5" /></> },
];

export function BottomNav() {
  const path = usePathname() ?? "/";
  return (
    <nav aria-label="Quick" className="v6-bottom-nav fixed inset-x-0 bottom-0 z-40 border-t border-line bg-background lg:hidden"
         style={{ paddingBottom: "env(safe-area-inset-bottom)" }}>
      <ul className="mx-auto grid h-15 max-w-[480px] grid-cols-4 px-2">
        {ITEMS.map((it) => {
          const on = it.match(path);
          return (
            <li key={it.href}>
              <Link href={it.href} aria-current={on ? "page" : undefined}
                    className={`flex h-full min-h-12 flex-col items-center justify-center gap-0.5 text-[0.6875rem] ${
                      on ? "font-semibold text-petrol" : "text-ink-muted"}`}>
                <svg viewBox="0 0 24 24" width={22} height={22} fill="none" stroke="currentColor"
                     strokeWidth={on ? 1.9 : 1.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                  {it.icon}
                </svg>
                {it.label}
                <span aria-hidden className={`mt-0.5 h-0.5 w-5 ${on ? "bg-petrol" : "bg-transparent"}`} />
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
