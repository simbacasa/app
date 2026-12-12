"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useRef, useState, type ReactNode } from "react";
import { PublishingWindow } from "../publishing-window";
import { loadPublishingEntry } from "../publishing-quick-start";
import { BackChevron } from "./back-link";
import type { PublishingEntry, PublishingKind } from "@/lib/publishing-types";

const options = [
  { kind: "offer", title: "Share a home", hint: "An entire home or a room that's free for a while.", icon: "/landing/welcome-house.png" },
  { kind: "search", title: "Post your search", hint: "Let the community know what kind of home you're looking for.", icon: "/icons/navigation/explore.png" },
] as const;

export function PostChoices({ onChoose }: { onChoose: (kind: PublishingKind) => void }) {
  return <div className="grid auto-rows-fr gap-3">
    {options.map(({ kind, title, hint, icon }) => (
      <button key={kind} type="button" onClick={() => onChoose(kind)}
        className="grid w-full cursor-pointer grid-cols-[2.5rem_minmax(0,1fr)_auto] items-center gap-3 border border-petrol bg-paper p-3 text-left hover:bg-petrol-tint focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-petrol active:shadow-[inset_2px_2px_var(--color-line-strong)] sm:p-4">
        <Image src={icon} width={40} height={40} alt="" unoptimized className="size-10 object-contain [image-rendering:pixelated]" />
        <span>
          <span className="v6-h2 block text-petrol">{title}</span>
          <span className="mt-1 block text-sm leading-snug text-ink-muted">{hint}</span>
        </span>
        <span className="rotate-180 text-petrol"><BackChevron /></span>
      </button>
    ))}
  </div>;
}

export function PostChooser({ onClose }: { onClose: () => void }) {
  const [kind, setKind] = useState<PublishingKind | null>(null);
  const [entry, setEntry] = useState<PublishingEntry | null>(null);
  const [error, setError] = useState("");
  const request = useRef<AbortController | null>(null);

  function close() {
    request.current?.abort();
    onClose();
  }

  async function choose(next: PublishingKind) {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setEntry(null);
    setError("");
    setKind(next);
    try {
      const nextEntry = await loadPublishingEntry(next, location.search, controller.signal);
      if (!controller.signal.aborted) setEntry(nextEntry);
    } catch {
      if (!controller.signal.aborted) setError("Couldn’t open publishing. Close this window and try again.");
    }
  }

  return <PublishingWindow kind={kind} entry={entry} error={error} onClose={close}
    choices={<PostChoices onChoose={choose} />} />;
}

export function PostChooserTrigger({ children, className }: { children: ReactNode; className: string }) {
  const trigger = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  return <>
    <button ref={trigger} type="button" className={className} aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(true)}>{children}</button>
    {open && <PostChooser onClose={() => {
      setOpen(false);
      requestAnimationFrame(() => trigger.current?.focus({ preventScroll: true }));
    }} />}
  </>;
}

export function PostChooserRoute() {
  const router = useRouter();
  return <PostChooser onClose={() => router.replace("/")} />;
}
