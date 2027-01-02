"use client";

import { TelegramUsernamePrompt } from "./telegram-username-prompt";
import { PostLimitNotice } from "./post-limit-notice";
import { ShareOwnPost } from "./post-sharing";

import { useAccountDraft } from "./use-account-draft";
import { useRouter } from "next/navigation";

import { Notification } from "@/components/v6/notification";
import { CompletionBody } from "./v6/completion-banner";
import { PublishingCelebration } from "./v6/publishing-celebration";
import { TelevisionLoading, useDelayedPending } from "./v6/television-loading";
import { PublishingProgress } from "./v6/step-progress";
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

const titles = { offer: "Post your home", search: explorePublishingCopy.en.search } as const;

export function PublishingWindow({ kind, entry, error, onClose, onNavigate = onClose, choices, page = false }: {
  kind: PublishingKind | null;
  choices?: ReactNode;
  page?: boolean;
  entry: PublishingEntry | null;
  error?: string;
  onClose: () => void;
  onNavigate?: () => void;
}) {
  const router = useRouter();
  const formId = useId();
  const [entryVisible, setEntryVisible] = useState(true);
  const [step, setStep] = useState<0 | 1>(0);
  /** When the review opened. "Publish" takes the place of "Continue", so a double tap must not reach it. */
  const reviewOpenedAt = useRef(-Infinity);
  const showReview = () => { reviewOpenedAt.current = performance.now(); setStep(1); };
  const focusTarget = useRef<string | null>(null);
  const stepLabel = useRef<HTMLOListElement>(null);
  const editStep = (next: 0 | 1, target?: string) => {
    if (next === step && target) { focusPublishingField(target); return; }
    focusTarget.current = target ?? null;
    setStep(next);
  };
  const [footer, setFooter] = useState<HTMLDivElement | null>(null);
  const [closing, setClosing] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadFailed, setUploadFailed] = useState(false);
  const [closingBusy, setClosingBusy] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [closingError, setClosingError] = useState("");
  const [busy, setBusy] = useState(false);
  const [lateRequirement, setLateRequirement] = useState<PublishingRequirement | null>(null);
  const [publishedPublicly, setPublishedPublicly] = useState(false);
  const [published, setPublished] = useState<number | null>(null);
  const [usernameVerified, setUsernameVerified] = useState(false);
  const [preparingDraft, setPreparingDraft] = useState(false);
  const [usernameIssue, setUsernameIssue] = useState<"missing" | "unavailable">();
  const ready = entry && "ready" in entry ? entry.ready : null;
  const draft = useAccountDraft(kind, ready?.accountDraft, busy || uploading || closing || published !== null);
  const dirty = draft.dirty;
  useEffect(() => {
    if (!dirty && !busy && !uploading && !uploadFailed) return;
    function protect(event: BeforeUnloadEvent) { event.preventDefault(); }
    window.addEventListener("beforeunload", protect);
    return () => window.removeEventListener("beforeunload", protect);
  }, [dirty, busy, uploading, uploadFailed]);
  const pending = Boolean(kind && !entry && !error);
  const showTuning = useDelayedPending(pending);
  const requirement = lateRequirement ?? (entry && "requirement" in entry ? entry.requirement : null);
  const limit = entry && "limit" in entry ? entry.limit : null;
  const usernamePrompt = Boolean(ready && !published && !requirement
    && (usernameIssue || (!usernameVerified && !preparingDraft && !ready.hasDirectContact)));
  async function checkRequirement(telegramUsername?: "missing" | "unavailable") {
    if (telegramUsername) {
      setUsernameIssue(telegramUsername);
      return;
    }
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
    if (busy || uploading || closingBusy || draft.status === "saving") return;
    if ((dirty || uploadFailed) && !published) { setClosingError(""); setConfirmDiscard(false); setClosing(true); }
    else onClose();
  };
  const publish = (id: number, publicSharing: boolean) => { setPublishedPublicly(publicSharing); setPublished(id); setBusy(false); };
  const offer = kind === "offer";

  async function saveAndClose() {
    if (!draft.snapshot || uploading || busy) return;
    setClosingBusy(true);
    setClosingError("");
    try {
      await draft.save(draft.snapshot);
      onNavigate();
      router.push("/my-posts");
    } catch (error) {
      setClosingError(error instanceof Error ? error.message : "Couldn’t save. Try again.");
    } finally {
      setClosingBusy(false);
    }
  }

  async function discardDraft() {
    setClosingBusy(true);
    setClosingError("");
    try {
      await draft.discard();
      onNavigate();
      router.push("/my-posts");
    } catch (error) {
      setClosingError(error instanceof Error ? error.message : "Couldn’t discard the draft. Try again.");
    } finally {
      setClosingBusy(false);
    }
  }

  const saveDisabled = busy || uploading || draft.status === "saving" || closingBusy || !draft.snapshot;
  const statusText = uploading ? "Uploading photos…" : draft.status === "saving" ? "Saving…" :
    draft.status === "error" ? draft.failure : uploadFailed ? "Some photos didn’t upload." : dirty ? "Unsaved changes" :
    draft.status === "saved" || ready?.accountDraft ? "Draft saved" : "";
  const failed = draft.status === "error" && !uploading;
  const goBack = () => step === 1 ? setStep(0) : entryVisible ? close() : setEntryVisible(true);
  const draftControls = ready ? {
    draftSnapshot: ready.accountDraft?.snapshot, onSnapshot: draft.capture,
    setDraftUploadBusy: setUploading, setDraftUploadFailure: setUploadFailed, saveForPublish: draft.save,
  } : {};
  const showForm = Boolean(ready && !entryVisible && !published && !requirement && !usernamePrompt);
  const entryOpen = Boolean(ready && entryVisible && !published && !requirement && !usernamePrompt);
  const showFooter = Boolean(kind && (closing || showForm || (ready && !published) || requirement || limit || error));
  if (pending && !showTuning && !choices) return null;

  const showChoices = !kind || (pending && !showTuning);
  const sizeEntry = showTuning && !ready;
  return (
    <><RetroDialog title={!showChoices && kind ? titles[kind] : "Create a post"} onClose={close} busy={busy || uploading || closingBusy || draft.status === "saving"} framed={!showChoices} writing={showForm || entryOpen} page={page} keepsText topAction onBack={showForm ? goBack : undefined} titleNote={showForm ? failed ? "Not saved yet" : statusText : undefined} compactFrame={!showForm} centerCompact compactFooter lockScroll softBackdrop={showChoices} bodyClassName={showChoices ? undefined : published ? "p-0" : entryVisible ? "px-4 pt-3 pb-4 sm:px-5" : "scroll-py-5 p-4 pb-6 sm:px-5 sm:pt-5"}
      bodyHeight={sizeEntry ? "var(--publishing-entry-height)" : undefined}
      subheader={showForm && (
        <>
          <PublishingProgress focusRef={stepLabel} step={step} />
          {failed && <p className="pt-1 text-xs/4 text-ink-muted sm:hidden">{statusText}</p>}
        </>
      )}
      footer={showFooter ? <div ref={setFooter} /> : undefined}>
      {showChoices && <div inert={pending}>{choices}</div>}
      {ready && !published && (
        <div hidden={Boolean(requirement) || usernamePrompt} inert={closingBusy}>
          {ready.limitReached && (entryVisible || (ready.accountDraft && step === 0)) && <PostLimitNotice kind={offer ? "offer" : "search"} />}
          {(entryVisible || (ready.accountDraft && step === 0)) && (ready.needsMembership
            ? <Notification className="mb-4" announce="off" title="Publishing needs a membership"
                action={<Link href="/membership" target="_blank" rel="noopener">View annual membership (opens in a new tab)</Link>}>
                You can write your post now and save it as a draft.
              </Notification>
            : ready.freePosting && <p className="mb-3 text-sm text-ink-muted">{ready.freePosting}</p>)}
          <ScrollStep key={entryVisible ? "entry" : step} focusTarget={focusTarget} stepLabel={stepLabel} />
          {offer
            ? <ListingForm aiEnabled={ready.aiEnabled} prefill={readPostPrefill(new URL(ready.path, "https://simbacasa.invalid").searchParams)}
                reviewMember={ready.member}
                wizard={{ ...draftControls, step, entryVisible, setEntryVisible, formId, draftPath: ready.path, ownerId: ready.ownerId, onRequirement: checkRequirement, onEditStep: editStep, onPublished: publish, setBusy, onManagePosts: () => void saveAndClose() }} onAdvance={showReview} />
            : <RequestForm searchAlerts={ready.searchAlerts} aiEnabled={ready.aiEnabled} ownPlaces={ready.ownPlaces} prefill={readPostPrefill(new URL(ready.path, "https://simbacasa.invalid").searchParams)}
                reviewMember={ready.member}
                wizard={{ ...draftControls, step, entryVisible, setEntryVisible, formId, draftPath: ready.path, ownerId: ready.ownerId, onRequirement: checkRequirement, onEditStep: editStep, onPublished: publish, setBusy, onManagePosts: () => void saveAndClose() }} onAdvance={showReview} />}
        </div>
      )}
      {usernamePrompt && !closing && <TelegramUsernamePrompt initialIssue={usernameIssue}
        onVerified={() => { setUsernameVerified(true); setUsernameIssue(undefined); }}
        onDraft={() => { setPreparingDraft(true); setUsernameIssue(undefined); }} />}
      {requirement && !closing && <Notification tone="action" title={requirement.title}>
        <p>{requirement.message}</p>
        {requirement.action && <Link className="btn btn-primary mt-3" href={requirement.action.href} prefetch={false} onNavigate={onNavigate}>
          {requirement.action.label}
        </Link>}
      </Notification>}
      {limit && <RetroError title={limit.title}>
        <p>{limit.message}</p><MyPostsLink className="v6-link action-text mt-2 inline-flex min-h-11 items-center" onNavigate={onNavigate}>Manage my posts</MyPostsLink>
      </RetroError>}
      {error && <RetroError>{error}</RetroError>}
      {showTuning && <TelevisionLoading caption="Opening editor..." className="grid min-h-full content-center" />}
      {published && <PublishingSuccess kind={offer ? "offer" : "search"} postId={published} publicSharing={publishedPublicly} onNavigate={onNavigate} />}
      {footer && createPortal(ready && !published ? <>
        {/* The status shares the buttons' row. Only a failure needs a line of its own. */}
        <div className={`flex items-stretch justify-between gap-1 sm:gap-2 ${failed ? "flex-wrap" : ""}`}>
          <p role="status" className={`self-center text-xs/4 text-ink-muted ${failed ? "w-full" : "order-1 min-w-min flex-1 px-1"}`}>{statusText}</p>
          <button type="button" className="btn btn-secondary min-w-0 !px-2" disabled={busy}
            onClick={goBack}>Back</button>
          <div className="order-2 flex min-w-0 items-stretch gap-1">
            <button type="button" className="btn btn-secondary min-w-0 !px-2 max-sm:!whitespace-normal" disabled={saveDisabled} onClick={() => void saveAndClose()}>Save &amp; close</button>
            {showForm && <button type="submit" form={formId} className="btn publishing-primary min-w-0 !px-2 max-sm:!whitespace-normal" disabled={busy || uploading || (step === 1 && draft.status === "saving")}
              onClick={event => { if (step === 1 && performance.now() - reviewOpenedAt.current < 800) event.preventDefault(); }}>
              {busy ? "Working…" : step === 1 ? <>Publish<span className="max-sm:sr-only"> {offer ? "your home" : "your search"}</span></> : "Continue\u00a0›"}
            </button>}
          </div>
        </div>
      </> : <button type="button" className="btn btn-secondary" onClick={close}>Close</button>, footer)}
    </RetroDialog>
    {closing && <RetroDialog title={confirmDiscard ? "Discard this draft?" : "Save your draft?"} compactFooter busy={closingBusy}
      onClose={() => setClosing(false)}
      footer={<div className="flex flex-wrap justify-end gap-2">
        <button type="button" className="btn btn-secondary" disabled={closingBusy} onClick={() => setClosing(false)}>Keep editing</button>
        <button type="button" className={confirmDiscard ? "btn btn-secondary" : "btn btn-primary"} disabled={closingBusy}
          onClick={() => void (confirmDiscard ? discardDraft() : saveAndClose())}>{confirmDiscard ? "Discard draft" : "Save & close"}</button>
      </div>}>
      <p>{confirmDiscard ? "This permanently deletes the draft from My Posts." : "You can pick up where you left off in My Posts."}</p>
      {!confirmDiscard && uploadFailed && <p className="mt-2 text-sm">Photos that failed to upload won’t be saved.</p>}
      {!confirmDiscard && <button type="button" className="v6-link action-text min-h-11" disabled={closingBusy} onClick={() => setConfirmDiscard(true)}>Discard draft</button>}
      {closingError && <p role="alert" className="mt-2">{closingError}</p>}
    </RetroDialog>}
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
      <p>{offer ? "Your home is now on the NoticeGlobe." : "The community can now see what kind of home you're looking for."}</p>
    </CompletionBody>
    <div className="flex justify-center px-4 pb-4">
      <ShareOwnPost kind={kind} id={postId} title={offer ? "Share your home offer" : "Share your home search"} isPublic={Boolean(publicSharing)} />
    </div>
  </section>;
}

function ScrollStep({ focusTarget, stepLabel }: {
  focusTarget: { current: string | null };
  stepLabel: { current: HTMLElement | null };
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
