"use client";

import { SharePost } from "./post-sharing";

import { UnsavedChanges } from "./unsaved-changes";

import { Notification } from "@/components/v6/notification";
import { CompletionBody } from "./v6/completion-banner";
import { PublishingCelebration } from "./v6/publishing-celebration";
import { TelevisionLoading, useDelayedPending } from "./v6/television-loading";
import { PublishingStepTabs } from "./v6/step-progress";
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
  const [publishedPublicly, setPublishedPublicly] = useState(false);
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
  const requirement = lateRequirement ?? (entry && "requirement" in entry ? entry.requirement : null);
  const limit = entry && "limit" in entry ? entry.limit : null;
  async function checkRequirement() {
    if (!ready || !kind) return;
    const query = new URL(ready.path, "https://simbacasa.invalid").searchParams;
    query.set("kind", kind);
    query.set("intent", "publish");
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
  const publish = (id: number, publicSharing: boolean) => { setPublishedPublicly(publicSharing); setPublished(id); setBusy(false); setDirty(false); };
  const offer = kind === "offer";

  const showForm = Boolean(ready && !entryVisible && !published && !requirement);
  const showFooter = Boolean(kind && (closing || showForm || requirement || limit || error));
  if (pending && !showTuning && !choices) return null;

  const showChoices = !kind || (pending && !showTuning);
  const sizeEntry = showTuning && !ready;
  return (
    <><RetroDialog title={!showChoices && kind ? titles[kind] : "Create a post"} onClose={close} busy={busy} framed={!showChoices} compactFrame={!showForm} centerCompact compactFooter lockScroll softBackdrop={showChoices} bodyClassName={showChoices ? undefined : published ? "p-0" : entryVisible ? "px-4 pt-3 pb-4 sm:px-5" : "scroll-py-5 p-4 pb-6 sm:px-5 sm:pt-5"}
      bodyHeight={sizeEntry ? "var(--publishing-entry-height)" : undefined}
      subheader={showForm && (
        <PublishingStepTabs focusRef={stepLabel} step={step} />
      )}
      footer={showFooter ? <div ref={setFooter} className={showForm && step === 1
        ? "grid grid-cols-2 items-stretch gap-2 sm:flex sm:items-center sm:justify-between"
        : "flex flex-wrap items-center justify-between gap-2"} /> : undefined}>
      {showChoices && <div inert={pending}>{choices}</div>}
      {ready && !published && (
        <div onChangeCapture={() => setDirty(true)} onInputCapture={() => setDirty(true)} hidden={Boolean(requirement)}>
          <ScrollStep key={entryVisible ? "entry" : step} focusTarget={focusTarget} stepLabel={stepLabel} />
          {offer
            ? <ListingForm telegramListingSharing={ready.telegramListingSharing} aiEnabled={ready.aiEnabled} prefill={readPostPrefill(new URL(ready.path, "https://simbacasa.invalid").searchParams)}
                reviewMember={ready.member}
                wizard={{ step, entryVisible, setEntryVisible, formId, draftPath: ready.path, ownerId: ready.ownerId, onRequirement: checkRequirement, onEditStep: editStep, onPublished: publish, setBusy }} onAdvance={() => { setDirty(true); setStep(1); }} />
            : <RequestForm telegramListingSharing={ready.telegramListingSharing} searchAlerts={ready.searchAlerts} aiEnabled={ready.aiEnabled} ownPlaces={ready.ownPlaces} prefill={readPostPrefill(new URL(ready.path, "https://simbacasa.invalid").searchParams)}
                reviewMember={ready.member}
                wizard={{ step, entryVisible, setEntryVisible, formId, draftPath: ready.path, ownerId: ready.ownerId, onRequirement: checkRequirement, onEditStep: editStep, onPublished: publish, setBusy }} onAdvance={() => { setDirty(true); setStep(1); }} />}
          {step === 1 && !ready.hasDirectContact && <p className="mt-4 text-sm text-ink-muted">
            To receive direct messages through this post, add a Telegram username to your account.
          </p>}
        </div>
      )}
      {requirement && !closing && <Notification tone="action" title={requirement.title}>
        <p>{requirement.message}</p>
        {requirement.action && <Link className="btn btn-primary mt-3" href={requirement.action.href} prefetch={false} onNavigate={onNavigate}>
          {requirement.action.label}
        </Link>}
      </Notification>}
      {limit && <RetroError title={limit.title}>
        <p>{limit.message}</p><MyPostsLink className="v6-link mt-2 inline-flex min-h-11 items-center" onNavigate={onNavigate}>Manage my posts</MyPostsLink>
      </RetroError>}
      {error && <RetroError>{error}</RetroError>}
      {showTuning && <TelevisionLoading caption="Opening editor..." className="grid min-h-full content-center" />}
      {published && <PublishingSuccess kind={offer ? "offer" : "search"} postId={published} publicSharing={publishedPublicly} onNavigate={onNavigate} />}
      {footer && createPortal(showForm ? <>
        <button type="button" className={`btn btn-secondary ${step === 1 ? "min-w-0 text-center max-sm:!whitespace-normal max-sm:!px-2 max-sm:!text-sm" : ""}`} disabled={busy} onClick={() => step === 0 ? setEntryVisible(true) : setStep(0)}>
          {step === 1 ? "Back to editing" : "‹ Back"}
        </button>
        <button type="submit" form={formId} className={`btn publishing-primary ${step === 1 ? "min-w-0 text-center max-sm:!whitespace-normal max-sm:!px-2 max-sm:!text-sm" : "max-[359px]:w-full"}`} disabled={busy}>
          {busy ? "Publishing…" : step === 1 ? (offer ? "Publish your home" : "Publish your search") : "Continue ›"}
        </button>
      </> : <button type="button" className="btn btn-secondary ml-auto" onClick={close}>Close</button>, footer)}
    </RetroDialog>
    {closing && <UnsavedChanges kind="post" onKeep={() => setClosing(false)} onDiscard={onClose} />}
    </>
  );
}

export function PublishingSuccess({ kind, postId, publicSharing, onNavigate }: {
  kind: PublishingKind;
  postId: number;
  publicSharing?: boolean;
  onNavigate?: () => void;
}) {
  const offer = kind === "offer";
  return <section className="publishing-success bg-paper">
    <PublishingCelebration kind={kind} />
    <CompletionBody headline={offer ? "Your home is on the map!" : "Your search is on the map!"} actions={<>
      <Link className="btn publishing-primary" href={offer ? `/listing/${postId}` : `/requests/${postId}`} onNavigate={onNavigate}>
        {offer ? "View your post" : "View your search"}
      </Link>
      <MyPostsLink className="btn btn-secondary" onNavigate={onNavigate}>My Posts</MyPostsLink>
    </>}>
      <p>{offer ? "Your home is now on the SimbaCasa Noticeboard." : "The community can now see what kind of home you're looking for."}</p>
    </CompletionBody>
    {publicSharing && <div className="flex justify-center px-4 pb-4">
      <SharePost path={`/share/${kind}/${postId}`} title={offer ? "Share your home offer" : "Share your home search"} />
    </div>}
  </section>;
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
