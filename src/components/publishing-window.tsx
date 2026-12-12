"use client";

import { explorePublishingCopy } from "@/lib/explore-copy";

import Link from "next/link";
import { MyPostsLink } from "@/components/my-posts-back";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { focusPublishingField } from "./ai-publishing-input";
import { ListingForm } from "@/components/listing-form";
import { RequestForm } from "@/components/request-form";
import { RetroDialog } from "@/components/v6/retro-dialog";
import { RetroError } from "@/components/v6/retro-error";
import { readPostPrefill } from "@/lib/post-prefill";
import type { PublishingEntry, PublishingKind, PublishingRequirement } from "@/lib/publishing-types";

const titles = { offer: "Share your home", search: explorePublishingCopy.en.search } as const;

export function PublishingWindow({ kind, entry, error, onClose, onNavigate = onClose, choices }: {
  kind: PublishingKind | null;
  choices?: ReactNode;
  entry: PublishingEntry | null;
  error?: string;
  onClose: () => void;
  onNavigate?: () => void;
}) {
  const formId = useId();
  const [entryVisible, setEntryVisible] = useState(true);
  const [step, setStep] = useState<0 | 1>(0);
  const focusTarget = useRef<string | null>(null);
  const stepLabel = useRef<HTMLDivElement>(null);
  const editStep = (next: 0 | 1, target?: string) => {
    if (next === step && target) { focusPublishingField(target); return; }
    focusTarget.current = target ?? null;
    setStep(next);
  };
  const [footer, setFooter] = useState<HTMLDivElement | null>(null);
  const [closing, setClosing] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [lateRequirement, setLateRequirement] = useState<PublishingRequirement | null>(null);
  const [published, setPublished] = useState<number | null>(null);
  useEffect(() => {
    if (!dirty && !busy) return;
    function protect(event: BeforeUnloadEvent) { event.preventDefault(); }
    window.addEventListener("beforeunload", protect);
    return () => window.removeEventListener("beforeunload", protect);
  }, [dirty, busy]);
  const ready = entry && "ready" in entry ? entry.ready : null;
  const requirement = lateRequirement ?? (entry && "requirement" in entry ? entry.requirement : null);
  const limit = entry && "limit" in entry ? entry.limit : null;
  async function checkRequirement() {
    if (!ready || !kind) return;
    const query = new URL(ready.path, "https://simbacasa.invalid").searchParams;
    query.set("kind", kind);
    try {
      const response = await fetch(`/api/publishing/entry?${query}`, { cache: "no-store", credentials: "same-origin" });
      if (!response.ok) return;
      const updated: PublishingEntry = await response.json();
      setLateRequirement("requirement" in updated ? updated.requirement : null);
    } catch {
      // The form already shows the server’s validation message and stays mounted.
    }
  }

  const close = () => {
    if (busy) return;
    if (dirty && !published) setClosing(true);
    else onClose();
  };
  const publish = (id: number) => { setPublished(id); setBusy(false); setDirty(false); };
  const offer = kind === "offer";
  const matchHref = offer ? `/explore?tab=people&offer=${published}&posted=${published}` : `/explore?mine=${published}&posted=${published}`;

  const showForm = Boolean(ready && !entryVisible && !published && !closing && !requirement);
  const showFooter = Boolean(kind && (closing || showForm || requirement || limit || error || published));
  return (
    <RetroDialog title={kind ? titles[kind] : "Create a post"} onClose={close} busy={busy} framed compactFrame={!showForm} lockScroll bodyClassName="p-4 sm:p-5"
      subheader={showForm && (
        <div ref={stepLabel} data-publishing-progress className="grid grid-cols-2 gap-3 font-retro text-lg leading-tight text-petrol" aria-live="polite" tabIndex={-1}>
          {[offer ? "01 Your home" : "01 Your search", "02 Review"].map((label, index) => (
            <div key={label} aria-current={index === step ? "step" : undefined}>
              <span className={`mb-1 block h-1 ${index <= step ? "bg-petrol" : "bg-line-strong"}`} />
              {label}
            </div>
          ))}
        </div>
      )}
      footer={showFooter ? <div ref={setFooter} className="flex flex-wrap items-center justify-between gap-2" /> : undefined}>
      {!kind && choices}
      {ready && !published && (
        <div onChangeCapture={() => setDirty(true)} onInputCapture={() => setDirty(true)} hidden={closing || Boolean(requirement)}>
          <ScrollStep key={entryVisible ? "entry" : step} focusTarget={focusTarget} stepLabel={stepLabel} />
          {offer
            ? <ListingForm aiEnabled={ready.aiEnabled} prefill={readPostPrefill(new URL(ready.path, "https://simbacasa.invalid").searchParams)}
                wizard={{ step, entryVisible, setEntryVisible, formId, draftPath: ready.path, ownerId: ready.ownerId, onRequirement: checkRequirement, onEditStep: editStep, onPublished: publish, setBusy }} onAdvance={() => { setDirty(true); setStep(1); }} />
            : <RequestForm aiEnabled={ready.aiEnabled} ownPlaces={ready.ownPlaces} notificationConnection={ready.notificationConnection} prefill={readPostPrefill(new URL(ready.path, "https://simbacasa.invalid").searchParams)}
                wizard={{ step, entryVisible, setEntryVisible, formId, draftPath: ready.path, ownerId: ready.ownerId, onRequirement: checkRequirement, onEditStep: editStep, onPublished: publish, setBusy }} onAdvance={() => { setDirty(true); setStep(1); }} />}
          {step === 1 && !ready.hasDirectContact && <p className="mt-4 text-sm text-ink-muted">
            To receive direct messages through this post, add a Telegram username to your account.
          </p>}
        </div>
      )}
      {closing && <div role="alert" className="space-y-2 py-3">
        <h3 className="v6-h2">Discard this draft?</h3>
        <p>Your current entries will be cleared when you close this window.</p>
      </div>}
      {requirement && !closing && <RetroError title={requirement.title}>
        <p>{requirement.message}</p>
        {requirement.action && <Link className="btn btn-primary mt-3" href={requirement.action.href} prefetch={false} onNavigate={onNavigate}>
          {requirement.action.label}
        </Link>}
      </RetroError>}
      {limit && <RetroError title={limit.title}>
        <p>{limit.message}</p><MyPostsLink className="v6-link mt-2 inline-flex min-h-11 items-center" onNavigate={onNavigate}>Manage my posts</MyPostsLink>
      </RetroError>}
      {error && <RetroError>{error}</RetroError>}
      {kind && !entry && !error && <p role="status">Opening your post…</p>}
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
      </> : showForm ? <>
        <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => step === 0 ? setEntryVisible(true) : setStep(0)}>
          ‹ Back
        </button>
        <button type="submit" form={formId} className="btn btn-primary" disabled={busy}>
          {busy ? "Publishing…" : step === 1 ? (offer ? "Publish your home" : "Publish your search") : "Continue ›"}
        </button>
      </> : <button type="button" className="btn btn-secondary ml-auto" onClick={close}>Close</button>, footer)}
    </RetroDialog>
  );
}

function ScrollStep({ focusTarget, stepLabel }: {
  focusTarget: { current: string | null };
  stepLabel: { current: HTMLDivElement | null };
}) {
  const marker = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const body = marker.current?.closest("[data-dialog-body]");
    body?.scrollTo({ top: 0 });
    const field = focusTarget.current;
    focusTarget.current = null;
    if (field) focusPublishingField(field);
    else stepLabel.current?.focus({ preventScroll: true });
  }, [focusTarget, stepLabel]);
  return <span ref={marker} />;
}
