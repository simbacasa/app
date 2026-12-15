"use client";

import { useEffect, useRef, useState, type MouseEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { RetroDialog } from "./v6/retro-dialog";
import { UnsavedChanges } from "./unsaved-changes";

export function SavedPostEditor({ title, back, children, de = false }: {
  title: string; back: string; children: ReactNode; de?: boolean;
}) {
  const router = useRouter();
  const body = useRef<HTMLDivElement>(null);
  const original = useRef<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const form = () => body.current?.querySelector<HTMLFormElement>("form[data-edit-state]");

  useEffect(() => {
    original.current = body.current?.querySelector<HTMLFormElement>("form[data-edit-state]")?.getAttribute("data-edit-state") ?? null;
  }, []);

  function leave() {
    router.push(back);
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
    <RetroDialog title={title} framed lockScroll wide onClose={close} seafoam>
      <div ref={body} onClickCapture={handleClick}>{children}</div>
    </RetroDialog>
    {confirming && <UnsavedChanges kind="post" de={de} onKeep={() => setConfirming(false)} onDiscard={leave}
      onSave={() => {
        setConfirming(false);
        requestAnimationFrame(() => form()?.requestSubmit());
      }} />}
  </>;
}
