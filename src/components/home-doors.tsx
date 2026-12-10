"use client";

import Link from "next/link";
import { PublishingQuickStart } from "./publishing-quick-start";

type Door = "home" | "share";

/** Find a home opens Explore. Sharing opens a quick-start form. */
const CHOICES: Record<Door, { title: string; hint: string }> = {
  home: { title: "A home", hint: "Rooms and flats members are sharing." },
  share: { title: "Share your home", hint: "Post your place, and see who's looking for one." },
};

export function HomeDoors({ choices = false, className = "" }: {
  /** Explore's window: larger choices with a line each. */
  choices?: boolean;
  className?: string;
}) {
  const choiceClass = "btn btn-secondary !flex !w-full !p-4 !text-left items-start justify-between gap-3";
  const primaryClass = "btn btn-primary !min-h-12 w-full";
  return (
    <div className={className}>
      <Link href="/explore" className={choices ? choiceClass : primaryClass}>
        {choices ? <DoorChoice door="home" /> : "Find a home"}
      </Link>
      <PublishingQuickStart kind="offer" className={choices ? choiceClass : primaryClass}>
        {choices ? <DoorChoice door="share" /> : "Share a home"}
      </PublishingQuickStart>
    </div>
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
