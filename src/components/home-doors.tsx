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
 * form filled in (through sign-in for visitors). The pop-up can switch doors.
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
      {open && <DoorDialog door={open} onDoor={setOpen} onClose={() => setOpen(null)} signedIn={signedIn} />}
    </>
  );
}

function DoorDialog({ door, onDoor, onClose, signedIn }: {
  door: Door; onDoor: (d: Door) => void; onClose: () => void; signedIn: boolean;
}) {
  const router = useRouter();
  return (
    <RetroDialog title={TITLES[door]} onClose={onClose} sheet bodyClassName="px-0 pt-4 pb-2 text-left">
      <div role="radiogroup" aria-label="What are you looking for?" className="mx-4 grid grid-cols-2 gap-2 sm:mx-6">
        {(["home", "share"] as const).map((d) => (
          <button key={d} type="button" role="radio" aria-checked={door === d} onClick={() => onDoor(d)}
                  className={`btn !min-h-10 text-sm ${door === d ? "btn-primary" : "btn-secondary"}`}>
            {d === "home" ? "A home" : "Share your home"}
          </button>
        ))}
      </div>
      <p className="mx-4 mt-4 text-[0.9375rem] text-ink-muted sm:mx-6">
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
      {door === "share" && (
        <p className="mx-4 mb-3 text-sm sm:mx-6">
          <Link href="/search/people" className="v6-link">Just see who&apos;s looking</Link>
        </p>
      )}
    </RetroDialog>
  );
}
