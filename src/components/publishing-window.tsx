"use client";

import { CompletionBanner, CompletionBody } from "./v6/completion-banner";
import { TelevisionLoading, useDelayedPending } from "./v6/television-loading";
import { StepProgress } from "./v6/step-progress";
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
import type { MatchNotificationConnection } from "@/lib/match-notification-preference";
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
  const pending = Boolean(kind && !entry && !error);
  const showTuning = useDelayedPending(pending);
  const ready = entry && "ready" in entry ? entry.ready : null;
  const [deferredConnection, setDeferredConnection] = useState<MatchNotificationConnection>();
  const deferredPath = kind === "search" && step === 1 && !entryVisible
    && ready && !ready.notificationConnection ? ready.path : null;
  useEffect(() => {
    if (!deferredPath || deferredConnection) return;
    const controller = new AbortController();
    const query = new URL(deferredPath, "https://simbacasa.invalid").searchParams;
    query.set("kind", "search");
    query.set("section", "notifications");
    void fetch(`/api/publishing/entry?${query}`, { signal: controller.signal, cache: "no-store" })
      .then(async response => {
        if (response.ok && !controller.signal.aborted) setDeferredConnection(await response.json());
      })
      .catch(() => { /* Notification setup is optional. */ });
    return () => controller.abort();
  }, [deferredPath, deferredConnection]);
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

  const showForm = Boolean(ready && !entryVisible && !published && !closing && !requirement);
  const showFooter = Boolean(kind && (closing || showForm || requirement || limit || error || published));
  if (pending && !showTuning && !choices) return null;

  const showChoices = !kind || (pending && !showTuning);
  const sizeEntry = showTuning || Boolean(ready && entryVisible && !closing && !published && !requirement);
  return (
    <RetroDialog title={!showChoices && kind ? titles[kind] : "Create a post"} onClose={close} busy={busy} framed compactFrame={!showForm} lockScroll bodyClassName={published ? "p-0" : "p-4 sm:p-5"}
      bodyHeight={sizeEntry ? "var(--publishing-entry-height)" : undefined}
      subheader={showForm && (
        <StepProgress focusRef={stepLabel} publishing step={step}
          labels={[offer ? "01 Your home" : "01 Your search", "02 Review"]} />
      )}
      footer={showFooter ? <div ref={setFooter} className="flex flex-wrap items-center justify-between gap-2" /> : undefined}>
      {showChoices && <div inert={pending}>{choices}</div>}
      {ready && !published && (
        <div onChangeCapture={() => setDirty(true)} onInputCapture={() => setDirty(true)} hidden={closing || Boolean(requirement)}>
          <ScrollStep key={entryVisible ? "entry" : step} focusTarget={focusTarget} stepLabel={stepLabel} />
          {offer
            ? <ListingForm aiEnabled={ready.aiEnabled} prefill={readPostPrefill(new URL(ready.path, "https://simbacasa.invalid").searchParams)}
                wizard={{ step, entryVisible, setEntryVisible, formId, draftPath: ready.path, ownerId: ready.ownerId, onRequirement: checkRequirement, onEditStep: editStep, onPublished: publish, setBusy }} onAdvance={() => { setDirty(true); setStep(1); }} />
            : <RequestForm aiEnabled={ready.aiEnabled} ownPlaces={ready.ownPlaces} notificationConnection={ready.notificationConnection ?? deferredConnection} prefill={readPostPrefill(new URL(ready.path, "https://simbacasa.invalid").searchParams)}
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
      {showTuning && <TelevisionLoading caption="Opening editor..." className="grid min-h-full content-center" />}
      {published && <>
        <CompletionBanner scene={offer ? "offer" : "search"} play />
        <CompletionBody headline={offer ? "Your home is out there!" : "Your search is out there!"} actions={<>
          <Link className="btn btn-primary" href={offer ? `/listing/${published}` : `/requests/${published}`} onNavigate={onNavigate}>{offer ? "View your post" : "View your search"}</Link>
          <MyPostsLink className="v6-link inline-flex min-h-11 items-center" onNavigate={onNavigate}>My Posts</MyPostsLink>
        </>}>
          <p>{offer ? "Your home is now on the SimbaCasa Noticeboard." : "The community can now see what kind of home you're looking for."}</p>
        </CompletionBody>
      </>}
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
