"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useNavTabOverride } from "./nav-tab";

/**
 * Signed-in phones: Explore, Post, My Posts, Profile (spec D12), always within
 * thumb reach. The logo in the masthead goes home.
 * Maps to existing routes. Hidden from lg up, where the header has room.
 */
export const NAV_ITEMS: { href: string; label: string; icon: string; match: (p: string) => boolean }[] = [
  { href: "/search", label: "Explore", match: (p) => p.startsWith("/search") || p.startsWith("/listing") || p === "/requests",
    icon: "explore" },
  { href: "/post", label: "Post", match: (p) => p === "/post" || p === "/new" || p.startsWith("/requests/new"),
    icon: "post" },
  { href: "/my-listings", label: "My Posts", match: (p) => p.startsWith("/my-listings") || /^\/requests\/\d/.test(p),
    icon: "my-posts" },
  { href: "/profile", label: "Profile", match: (p) => p.startsWith("/profile") || p.startsWith("/members"),
    icon: "profile" },
];

export function BottomNav() {
  const path = usePathname() ?? "/";
  // A page can claim its tab (own listing or search: My Posts; someone else's search: Explore).
  const override = useNavTabOverride();
  return (
    <nav aria-label="Quick" className="v6-bottom-nav fixed inset-x-0 bottom-0 z-40 border-t border-line bg-background lg:hidden"
         style={{ paddingBottom: "env(safe-area-inset-bottom)" }}>
      <ul className="mx-auto grid h-15 max-w-[480px] grid-cols-4 px-2">
        {NAV_ITEMS.map((it) => {
          const on = override ? it.icon === override : it.match(path);
          return (
            <li key={it.href}>
              <Link href={it.href} aria-current={on ? "page" : undefined}
                    className={`flex h-full min-h-12 flex-col items-center justify-center gap-0.5 text-[0.6875rem] ${
                      on ? "font-semibold text-petrol" : "text-ink-muted"}`}>
                <Image src={`/icons/navigation/${it.icon}.png`} alt=""
                       width={32} height={32} unoptimized className="[image-rendering:pixelated]" />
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

/**
 * Desktop: the same pixel icons, labels, order and active state as the phone
 * bar, in a compact row beside the logo. Post is the strong action. Signed
 * out, only Explore (the header adds Log in / Join next to it).
 */
export function DesktopNav({ signedIn }: { signedIn: boolean }) {
  const path = usePathname() ?? "/";
  const override = useNavTabOverride();
  const items = signedIn ? NAV_ITEMS : NAV_ITEMS.filter((it) => it.icon === "explore");
  return (
    <nav aria-label="Main" className="hidden lg:block">
      <ul className="flex items-stretch gap-1">
        {items.map((it) => {
          const on = override ? it.icon === override : it.match(path);
          const post = it.icon === "post";
          return (
            <li key={it.href}>
              <Link href={it.href} aria-current={on ? "page" : undefined}
                    className={post
                      ? "btn btn-primary mx-1 h-full !min-h-12 gap-2 !px-3.5"
                      : `flex h-full min-h-12 items-center gap-2 border-b-2 px-2.5 text-[0.9375rem] hover:bg-petrol-tint ${
                          on ? "border-petrol font-semibold text-petrol" : "border-transparent text-ink-soft hover:text-petrol"}`}>
                <Image src={`/icons/navigation/${it.icon}.png`} alt=""
                       width={28} height={28} unoptimized
                       className={`[image-rendering:pixelated] ${post ? "bg-background" : ""}`} />
                {it.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
