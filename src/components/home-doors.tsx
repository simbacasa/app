"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { RetroDialog } from "@/components/v6/retro-dialog";
import { SearchForm } from "@/components/search-form";
import { prefillGateHref } from "@/lib/member-gate";
import { postFormHref } from "@/lib/post-prefill";

type Door = "home" | "share";

const TITLES: Record<Door, string> = { home: "Find a home", share: "Share your home" };

/**
 * The two doors, "Find a home" and "Share a home". Each opens a pop-up with
 * the few things that matter, then goes on: to the results, or to the post
 * form filled in (through sign-in for visitors). Each pop-up does one thing.
 */
const CHOICES: Record<Door, { title: string; hint: string }> = {
  home: { title: "A home", hint: "Rooms and flats members are sharing." },
  share: { title: "Share your home", hint: "Post your place, and see who's looking for one." },
};

export function HomeDoors({ signedIn, choices = false, className = "" }: {
  signedIn: boolean;
  /** Explore's window: larger choices with a line each. */
  choices?: boolean;
  className?: string;
}) {
  const [open, setOpen] = useState<Door | null>(null);
  return (
    <>
      <div className={className}>
        {(["home", "share"] as const).map((door) => choices ? (
          <button key={door} type="button" aria-haspopup="dialog" onClick={() => setOpen(door)}
                  className="btn btn-secondary !flex !w-full !p-4 !text-left items-start justify-between gap-3">
            <span>
              <span className="block text-[1.0625rem] font-medium">{CHOICES[door].title}</span>
              <span className="mt-1 block text-sm font-normal leading-relaxed text-ink-muted">{CHOICES[door].hint}</span>
            </span>
            <span aria-hidden className="mt-1 text-petrol">›</span>
          </button>
        ) : (
          <button key={door} type="button" aria-haspopup="dialog" onClick={() => setOpen(door)}
                  className="btn btn-primary !min-h-12 w-full">
            {door === "home" ? "Find a home" : "Share a home"}
          </button>
        ))}
      </div>
      {open && <DoorDialog door={open} onClose={() => setOpen(null)} signedIn={signedIn} />}
    </>
  );
}

function DoorDialog({ door, onClose, signedIn }: {
  door: Door; onClose: () => void; signedIn: boolean;
}) {
  const router = useRouter();
  return (
    <RetroDialog title={TITLES[door]} onClose={onClose} sheet bodyClassName="px-0 pt-4 pb-2 text-left">
      <p className="mx-4 text-[0.9375rem] text-ink-muted sm:mx-6">
        {door === "home"
          ? "Where and when? You'll see homes that fit, and the ones that nearly do."
          : "Have a room or a flat free? Start with the basics. Photos and the address come next."}
      </p>
      <Suspense fallback={<div className="h-64" />}>
        {door === "home"
          ? <SearchForm key="home" mode="homes" onSearch={onClose} />
          : <SearchForm key="share" mode="share"
              onQuery={(q) => router.push(signedIn ? postFormHref(q) : prefillGateHref("share", q))} />}
      </Suspense>
      {/* Not sure yet? Browse what's posted, newest first. */}
      <p className="mx-4 mb-3 text-center text-sm sm:mx-6">
        {door === "home"
          ? <Link href="/explore?sort=newest" className="v6-link">Just browse homes</Link>
          : <Link href="/explore?tab=people" className="v6-link">Just see who&apos;s looking</Link>}
      </p>
    </RetroDialog>
  );
}
