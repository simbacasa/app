"use client";

import { explorePublishingCopy } from "@/lib/explore-copy";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { focusPublishingField } from "./ai-publishing-input";
import { ListingForm } from "@/components/listing-form";
import { RequestForm } from "@/components/request-form";
import { RetroDialog } from "@/components/v6/retro-dialog";
import { RetroError } from "@/components/v6/retro-error";
import { readPostPrefill } from "@/lib/post-prefill";
import type { PublishingEntry, PublishingKind } from "@/lib/publishing-types";

const titles = { offer: "Share your home", search: explorePublishingCopy.en.search } as const;

export function PublishingWindow({ kind, entry, error, onClose, onNavigate = onClose }: {
  kind: PublishingKind;
  entry: PublishingEntry | null;
  error?: string;
  onClose: () => void;
  onNavigate?: () => void;
}) {
  const formId = useId();
  const [step, setStep] = useState<0 | 1 | 2>(0);
  const focusTarget = useRef<string | null>(null);
  const editStep = (next: 0 | 1, target?: string) => {
    if (next === step && target) { focusPublishingField(target); return; }
    focusTarget.current = target ?? null;
    setStep(next);
  };
  const [footer, setFooter] = useState<HTMLDivElement | null>(null);
  const [closing, setClosing] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [published, setPublished] = useState<number | null>(null);
  useEffect(() => {
    if (!dirty && !busy) return;
    function protect(event: BeforeUnloadEvent) { event.preventDefault(); }
    window.addEventListener("beforeunload", protect);
    return () => window.removeEventListener("beforeunload", protect);
  }, [dirty, busy]);
  const ready = entry && "ready" in entry ? entry.ready : null;
  const limit = entry && "limit" in entry ? entry.limit : null;
  const close = () => {
    if (busy) return;
    if (dirty && !published) setClosing(true);
    else onClose();
  };
  const publish = (id: number) => { setPublished(id); setBusy(false); setDirty(false); };
  const offer = kind === "offer";
  const matchHref = offer ? `/explore?tab=people&offer=${published}&posted=${published}` : `/explore?mine=${published}&posted=${published}`;

  return (
    <RetroDialog title={titles[kind]} onClose={close} busy={busy} sheet wide lockScroll
      footer={<div ref={setFooter} className="flex flex-wrap items-center justify-between gap-2" />}>
      {ready && !published && (
        <div onChangeCapture={() => setDirty(true)} onInputCapture={() => setDirty(true)} hidden={closing}>
          <div className="sticky -top-4 z-10 mb-3 border-b border-line bg-background py-2">
            <p className="font-retro text-xl text-petrol" aria-live="polite" tabIndex={-1}>
              {step + 1} of 3 · {["Basics", "Details", "Review"][step]}
            </p>
          </div>
          <ScrollStep key={step} focusTarget={focusTarget} />
          {offer
            ? <ListingForm aiEnabled={ready.aiEnabled} prefill={readPostPrefill(new URL(ready.path, "https://simbacasa.invalid").searchParams)}
                wizard={{ step, formId, draftPath: ready.path, onEditStep: editStep, onPublished: publish, setBusy }} onAdvance={() => { setDirty(true); setStep(step === 0 ? 1 : 2); }} />
            : <RequestForm aiEnabled={ready.aiEnabled} ownPlaces={ready.ownPlaces} prefill={readPostPrefill(new URL(ready.path, "https://simbacasa.invalid").searchParams)}
                wizard={{ step, formId, draftPath: ready.path, onEditStep: editStep, onPublished: publish, setBusy }} onAdvance={() => { setDirty(true); setStep(step === 0 ? 1 : 2); }} />}
        </div>
      )}
      {closing && <div role="alert" className="space-y-2 py-3">
        <h3 className="v6-h2">Discard this draft?</h3>
        <p>Your current entries will be cleared when you close this window.</p>
      </div>}
      {limit && <RetroError title={limit.title}>
        <p>{limit.message}</p><Link className="v6-link mt-2 inline-flex min-h-11 items-center" href="/my-listings" onNavigate={onNavigate}>Manage my posts</Link>
      </RetroError>}
      {error && <RetroError>{error}</RetroError>}
      {!entry && !error && <p role="status">Opening your post…</p>}
      {published && <div role="status" className="space-y-3 py-3">
        <h3 className="v6-h2">{offer ? "Your home is up." : "Your search is up."}</h3>
        <p>{offer ? "Explore home searches to see who might be a good fit." : "Explore homes to see which ones fit your search."}</p>
        <div className="flex flex-wrap gap-3">
          <Link className="btn btn-primary" href={matchHref} onNavigate={onNavigate}>{offer ? "Explore matching home searches" : "Explore matching homes"}</Link>
          <Link className="btn btn-secondary" href={offer ? `/listing/${published}` : `/requests/${published}`} onNavigate={onNavigate}>View your post</Link>
        </div>
      </div>}
      {footer && createPortal(closing ? <>
        <button type="button" className="btn btn-secondary" onClick={() => setClosing(false)}>Keep editing</button>
        <button type="button" className="btn btn-primary" onClick={onClose}>Discard and close</button>
      </> : ready && !published ? <>
        <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => step === 0 ? close() : setStep(step === 2 ? 1 : 0)}>
          {step === 0 ? "Cancel" : "Back"}
        </button>
        <button type="submit" form={formId} className="btn btn-primary" disabled={busy}>
          {busy ? "Publishing…" : step === 2 ? (offer ? "Publish your home" : "Publish your search") : "Continue"}
        </button>
      </> : <button type="button" className="btn btn-secondary ml-auto" onClick={onClose}>Close</button>, footer)}
    </RetroDialog>
  );
}

function ScrollStep({ focusTarget }: { focusTarget: { current: string | null } }) {
  const marker = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const body = marker.current?.closest("[data-dialog-body]");
    body?.scrollTo({ top: 0 });
    const field = focusTarget.current;
    focusTarget.current = null;
    if (field) focusPublishingField(field);
    else marker.current?.previousElementSibling?.querySelector("p")?.focus();
  }, [focusTarget]);
  return <span ref={marker} />;
}
