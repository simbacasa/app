"use client";

import { useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { postPrefillQuery } from "@/lib/post-prefill";
import { PublishingWindow } from "@/components/publishing-window";
import type { PublishingEntry, PublishingKind } from "@/lib/publishing-types";

export function PublishingQuickStart({ kind, locale = "en", className, children, prefill }: {
  kind: PublishingKind;
  locale?: "en" | "de";
  className: string;
  children: ReactNode;
  prefill?: string;
}) {
  const [open, setOpen] = useState(false);
  const [entry, setEntry] = useState<PublishingEntry | null>(null);
  const [error, setError] = useState("");
  const router = useRouter();
  const request = useRef<AbortController | null>(null);
  function close() {
    request.current?.abort();
    setOpen(false);
  }

  async function start() {
    request.current?.abort();
    const pending = new AbortController();
    request.current = pending;
    setOpen(true);
    setEntry(null);
    setError("");
    const query = new URLSearchParams(postPrefillQuery(new URLSearchParams(prefill ?? location.search)));
    query.set("kind", kind);
    try {
      const response = await fetch(`/api/publishing/entry?${query}`, { signal: pending.signal });
      if (!response.ok) throw new Error();
      const entry: PublishingEntry = await response.json();
      if (pending.signal.aborted) return;
      if ("redirect" in entry) { setOpen(false); router.push(entry.redirect); }
      else setEntry(entry);
    } catch {
      if (!pending.signal.aborted) setError("Couldn’t open publishing. Close this window and try again.");
    }
  }

  return (
    <>
      <button type="button" lang={locale} aria-haspopup="dialog" className={`action-text ${className}`} onClick={start}>
        {children}
      </button>
      {open && <PublishingWindow kind={kind} entry={entry} error={error} onClose={close} />}
    </>
  );
}
