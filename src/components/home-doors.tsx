"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { RetroDialog } from "@/components/v6/retro-dialog";
import { SearchForm } from "@/components/search-form";
import { prefillGateHref } from "@/lib/member-gate";
import { postFormHref } from "@/lib/post-prefill";

type Door = "home" | "share";

/** Find a home opens Explore. Sharing opens a quick-start form. */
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
  const [open, setOpen] = useState(false);
  const choiceClass = "btn btn-secondary !flex !w-full !p-4 !text-left items-start justify-between gap-3";
  const primaryClass = "btn btn-primary !min-h-12 w-full";
  return (
    <>
      <div className={className}>
        <Link href="/explore" className={choices ? choiceClass : primaryClass}>
          {choices ? <DoorChoice door="home" /> : "Find a home"}
        </Link>
        <button type="button" aria-haspopup="dialog" onClick={() => setOpen(true)}
                className={choices ? choiceClass : primaryClass}>
          {choices ? <DoorChoice door="share" /> : "Share a home"}
        </button>
      </div>
      {open && <ShareDialog onClose={() => setOpen(false)} signedIn={signedIn} />}
    </>
  );
}

function DoorChoice({ door }: { door: Door }) {
  return (
    <>
      <span>
        <span className="block text-[1.0625rem] font-medium">{CHOICES[door].title}</span>
        <span className="mt-1 block text-sm font-normal leading-relaxed text-ink-muted">{CHOICES[door].hint}</span>
      </span>
      <span aria-hidden className="mt-1 text-petrol">›</span>
    </>
  );
}

function ShareDialog({ onClose, signedIn }: {
  onClose: () => void; signedIn: boolean;
}) {
  const router = useRouter();
  return (
    <RetroDialog title="Share your home" onClose={onClose} sheet bodyClassName="px-0 pt-4 pb-2 text-left">
      <p className="mx-4 text-[0.9375rem] text-ink-muted sm:mx-6">
        Have a room or a flat free? Start with the basics. Photos and the address come next.
      </p>
      <Suspense fallback={<div className="h-64" />}>
        <SearchForm mode="share" onQuery={(q) => router.push(signedIn ? postFormHref(q) : prefillGateHref("share", q))} />
      </Suspense>
      <p className="mx-4 mb-3 text-center text-sm sm:mx-6">
        <Link href="/explore?tab=people" className="v6-link">Just see who&apos;s looking</Link>
      </p>
    </RetroDialog>
  );
}
