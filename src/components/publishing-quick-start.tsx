"use client";

import { useRef, useState, type ReactNode } from "react";
import { postPrefillQuery } from "@/lib/post-prefill";
import { PublishingWindow } from "@/components/publishing-window";
import type { PublishingEntry, PublishingKind } from "@/lib/publishing-types";

export async function loadPublishingEntry(kind: PublishingKind, search: string, signal: AbortSignal): Promise<PublishingEntry> {
  const query = new URLSearchParams(postPrefillQuery(new URLSearchParams(search)));
  query.set("kind", kind);
  const response = await fetch(`/api/publishing/entry?${query}`, { signal, cache: "no-store", credentials: "same-origin" });
  if (!response.ok) throw new Error("Publishing unavailable");
  return response.json();
}

export function PublishingQuickStart({ kind, locale = "en", className, children, prefill, accent }: {
  kind: PublishingKind;
  locale?: "en" | "de";
  className: string;
  children: ReactNode;
  prefill?: string;
  /** Shows the post's category colour, where people choose between the two. */
  accent?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [entry, setEntry] = useState<PublishingEntry | null>(null);
  const [error, setError] = useState("");
  const trigger = useRef<HTMLButtonElement>(null);
  const request = useRef<AbortController | null>(null);
  function close() {
    request.current?.abort();
    setOpen(false);
    requestAnimationFrame(() => trigger.current?.focus({ preventScroll: true }));
  }

  async function start() {
    if (request.current && !request.current.signal.aborted) return;
    const pending = new AbortController();
    request.current = pending;
    setOpen(true);
    setEntry(null);
    setError("");
    try {
      const entry = await loadPublishingEntry(kind, prefill ?? location.search, pending.signal);
      if (pending.signal.aborted) return;
      setEntry(entry);
    } catch {
      if (!pending.signal.aborted) setError("Couldn’t open publishing. Close this window and try again.");
    } finally {
      if (request.current === pending) request.current = null;
    }
  }

  return (
    <>
      <button ref={trigger} type="button" lang={locale} aria-haspopup="dialog" data-post-accent={accent ? kind : undefined} className={`action-text ${className}`} onClick={start}>
        {children}
      </button>
      {open && <PublishingWindow kind={kind} entry={entry} error={error} onClose={close} />}
    </>
  );
}
