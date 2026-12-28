"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, type ReactNode } from "react";
import { PublishingWindow } from "../publishing-window";
import { loadPublishingEntry } from "../publishing-quick-start";
import { QuickChoiceContent, QuickChoices, quickChoiceClass } from "../quick-choice";
import { leaveWindow } from "@/lib/window-history";
import type { PublishingEntry, PublishingKind } from "@/lib/publishing-types";

const options = [
  { kind: "offer", title: "Share a home", hint: "An entire home or a room that's free for a while.", icon: "/landing/welcome-house.png" },
  { kind: "search", title: "Post your search", hint: "Let the community know what kind of home you're looking for.", icon: "/icons/navigation/explore.png" },
] as const;

export function PostChoices({ onChoose }: { onChoose: (kind: PublishingKind) => void }) {
  return <QuickChoices>
    {options.map(({ kind, title, hint, icon }) => (
      <button key={kind} type="button" data-post-accent={kind} onClick={() => onChoose(kind)} className={`post-category-choice ${quickChoiceClass}`}>
        <QuickChoiceContent icon={icon} title={title} description={hint} />
      </button>
    ))}
  </QuickChoices>;
}

export function PostChooser({ onClose, page }: { onClose: () => void; page?: boolean }) {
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

  return <PublishingWindow kind={kind} entry={entry} error={error} onClose={close} page={page}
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
  return <PostChooser page onClose={() => leaveWindow(() => router.replace("/"))} />;
}
