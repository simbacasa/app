"use client";

import { useState, type ReactNode } from "react";
import { RetroDialog } from "./v6/retro-dialog";
import Link from "next/link";
import { DetailedSearch } from "./explore/detailed-search";
import { PublishingQuickStart } from "./publishing-quick-start";

type Door = "home" | "share";

/** The homepage doors open the shared search and publishing windows. */
const CHOICES: Record<Door, { title: string; hint: string }> = {
  home: { title: "A home", hint: "Rooms and flats members are sharing." },
  share: { title: "Share your home", hint: "Post your place and see who's looking for one." },
};

export function HomeDoors({ choices = false, className = "", auth, resume }: {
  /** Explore's window: larger choices with a line each. */
  choices?: boolean;
  className?: string;
  auth?: { find: ReactNode; share: ReactNode };
  resume?: string;
}) {
  const choiceClass = "btn btn-secondary !flex !w-full !p-4 !text-left items-start justify-between gap-3";
  const primaryClass = "btn btn-primary !min-h-12 w-full";
  const shareClass = `${primaryClass} btn-everyday btn-welcome-share`;
  const [intent, setIntent] = useState<"find" | "share" | null>(null);
  if (auth) return (
    <div className={className}>
      <button type="button" className={primaryClass} aria-haspopup="dialog" onClick={() => setIntent("find")}>Find a home</button>
      <button type="button" className={shareClass} aria-haspopup="dialog" onClick={() => setIntent("share")}>Share a home</button>
      {intent && <RetroDialog title="Welcome to SimbaCasa" lockScroll onClose={() => setIntent(null)}>
        {auth[intent]}
      </RetroDialog>}
    </div>
  );
  return (
    <div className={className}>
      {choices ? (
        <Link href="/explore" className={choiceClass}><DoorChoice door="home" /></Link>
      ) : (
        <DetailedSearch tab="homes" homepage={{}} label="Find a home" initialOpen={resume === "find"} triggerClassName={primaryClass} showIcon={false} />
      )}
      <PublishingQuickStart kind="offer" className={choices ? choiceClass : shareClass}>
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
