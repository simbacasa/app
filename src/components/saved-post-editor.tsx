"use client";

import { useEffect, useRef, useState, type MouseEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { clearPublishingDraft, readPublishingDraft } from "@/lib/membership-draft";
import { returnFromPostEditor } from "./post-edit-link";
import { EditPostBar } from "./edit-post-actions";
import { RetroDialog } from "./v6/retro-dialog";
import { UnsavedChanges } from "./unsaved-changes";

export function SavedPostEditor({ title, back, children, de = false }: {
  title: string; back: string; children: ReactNode; de?: boolean;
}) {
  const router = useRouter();
  const body = useRef<HTMLDivElement>(null);
  const original = useRef<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [bar, setBar] = useState<HTMLDivElement | null>(null);
  const form = () => body.current?.querySelector<HTMLFormElement>("form[data-edit-state]");

  useEffect(() => {
    original.current = body.current?.querySelector<HTMLFormElement>("form[data-edit-state]")?.getAttribute("data-edit-state") ?? null;
  }, []);

  useEffect(() => {
    function protect(event: BeforeUnloadEvent) {
      const current = form();
      if (current && (current.getAttribute("aria-busy") === "true" || current.getAttribute("data-edit-state") !== original.current)) {
        event.preventDefault();
      }
    }
    window.addEventListener("beforeunload", protect);
    return () => window.removeEventListener("beforeunload", protect);
  }, []);

  function leave() {
    returnFromPostEditor(router, back);
  }

  function discard() {
    if (readPublishingDraft()?.path === location.pathname + location.search) clearPublishingDraft();
    leave();
  }

  function close() {
    const editor = form();
    if (editor?.getAttribute("aria-busy") === "true") return;
    if (editor && editor.getAttribute("data-edit-state") !== original.current) setConfirming(true);
    else leave();
  }

  function handleClick(event: MouseEvent<HTMLDivElement>) {
    const link = (event.target as Element).closest("a[data-edit-cancel]");
    if (link) {
      event.preventDefault();
      close();
    }
  }

  return <>
    <RetroDialog title={title} framed writing page keepsText lockScroll wide onClose={close} seafoam compactFooter topAction footer={<div ref={setBar} />}>
      <div ref={body} onClickCapture={handleClick}><EditPostBar value={bar}>{children}</EditPostBar></div>
    </RetroDialog>
    {confirming && <UnsavedChanges kind="post" de={de} onKeep={() => setConfirming(false)} onDiscard={discard}
      onSave={() => {
        setConfirming(false);
        requestAnimationFrame(() => form()?.requestSubmit());
      }} />}
  </>;
}
