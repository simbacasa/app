"use client";

import { Notification } from "@/components/v6/notification";
import { AccordionSummary } from "@/components/v6/accordion-summary";

import Image from "next/image";
import { useId, useRef, useState } from "react";
import { RetroError } from "@/components/v6/retro-error";

import { TelevisionLoading, useDelayedPending } from "@/components/v6/television-loading";

export type ClarificationItem = { label: string; target: string; step: 0 | 1 };

const copy = {
  offer: {
    description: "Describe your home in your own words or paste an existing post. We'll fill in the details for you.",
    placeholder: "I'm sharing my sunny room in Kreuzberg from mid-January until the end of February. It's €650 per month, including utilities...",
  },
  search: {
    description: "Describe what you're looking for in your own words or paste an existing search. We'll fill in the details for you.",
    placeholder: "I'm looking for a room in Berlin from mid-January until the end of February. My budget is around €700 per month...",
  },
};

function EntryHeading({ icon, children }: { icon: string; children: string }) {
  return <h3 className="v6-h2 flex items-center gap-2 text-petrol">
    <Image src={`/icons/navigation/${icon}.png`} alt="" width={24} height={24} unoptimized className="shrink-0 [image-rendering:pixelated]" />
    {children}
  </h3>;
}

export function AIPublishingInput<Draft extends { description: string; reviewExcerpts: string[] }>({
  kind, descriptionLimit, onDraft, missing = [], onClarify, onManual, onEditText, onBusy,
  entryVisible, enabled = true, post, onTextChange, onReview,
}: {
  kind: "offer" | "search";
  descriptionLimit: number;
  onDraft: (draft: Draft) => void;
  onManual?: () => void;
  onEditText?: () => void;
  onBusy?: (busy: boolean) => void;
  missing?: ClarificationItem[];
  onClarify?: (item: ClarificationItem) => void;
  onReview?: (review: boolean) => void;
  entryVisible: boolean;
  enabled?: boolean;
  post: string;
  onTextChange: (text: string) => void;
}) {
  const id = useId();
  const [busy, setBusy] = useState(false);
  const [review, setReview] = useState<{ excerpts: string[]; overflow: string | null } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const pending = useRef(false);
  const showTuning = useDelayedPending(busy && entryVisible);

  async function run() {
    if (pending.current || !post.trim()) return;
    pending.current = true;
    setBusy(true);
    onBusy?.(true);
    setError(null);
    try {
      const response = await fetch("/api/listings/draft", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ post, kind }),
      });
      const body = await response.json().catch(() => ({})) as { draft?: Draft; error?: string };
      if (!response.ok || !body.draft) {
        setError(body.error ?? "We couldn’t organise your text. Try again or fill in the details manually.");
        return;
      }
      onDraft(body.draft);
      onReview?.(true);
      setReview({
        excerpts: body.draft.reviewExcerpts ?? [],
        overflow: body.draft.description.length > descriptionLimit ? body.draft.description : null,
      });
    } catch {
      setError("We couldn’t organise your text. Try again or fill in the details manually.");
    } finally {
      pending.current = false;
      setBusy(false);
      onBusy?.(false);
    }
  }

  if (entryVisible) return (
    <section className="relative">
      <div className={`space-y-2 sm:space-y-3 ${showTuning ? "invisible" : ""}`} inert={showTuning}>
        <div className="space-y-1.5 sm:space-y-2">
          <EntryHeading icon="post">Write or paste a text.</EntryHeading>
          <p id={`${id}-hint`} className="text-sm text-ink-muted">{copy[kind].description}</p>
          <label className="sr-only" htmlFor={id}>Post text</label>
          <textarea id={id} rows={4} maxLength={6000} aria-describedby={`${id}-hint ${id}-review ${id}-privacy`}
            className="field resize-y max-sm:h-[84px] sm:min-h-32" value={post} disabled={busy}
            onChange={event => onTextChange(event.target.value)} placeholder={copy[kind].placeholder} />
          <p id={`${id}-review`} className="text-sm text-ink-muted">You’ll be able to review and edit everything before publishing.</p>
          <p id={`${id}-privacy`} className="text-xs text-ink-muted">
            Claude processes your text. Leave out exact addresses, contact details, identity documents and bank details.
          </p>
          {!enabled && <Notification announce="off">Text assistance is unavailable. You can still enter the details manually.</Notification>}
          {error && <RetroError>{error}</RetroError>}
          <button type="button" onClick={run} disabled={!enabled || busy || !post.trim()} className={`btn w-full ${enabled ? "publishing-primary" : "btn-secondary"}`}>Continue with text ›</button>
        </div>
        <div className="flex items-center gap-3 text-xs text-ink-muted before:h-px before:flex-1 before:bg-line after:h-px after:flex-1 after:bg-line">or</div>
        <div className="space-y-1.5 sm:space-y-2">
          <EntryHeading icon="my-posts">Fill in the details.</EntryHeading>
          <p className="text-sm text-ink-muted">Create your post step by step using our form.</p>
          <button type="button" disabled={busy} className={`btn w-full ${enabled ? "btn-secondary" : "publishing-primary"}`} onClick={() => {
            setReview(null);
            onReview?.(false);
            onManual?.();
          }}>Enter details manually ›</button>
        </div>
      </div>
      {showTuning && <TelevisionLoading className="absolute inset-0 grid content-center" />}
    </section>
  );
  if (!review) return null;
  return (
    <section className="space-y-2 pb-2">
      <h3 className="v6-h2 text-petrol">Your post is&nbsp;taking shape.</h3>
      <p className="text-sm text-ink-muted">We’ve filled in what we could. Review your details and complete the highlighted fields.</p>
      <div className="flex flex-wrap items-start gap-x-4 text-sm">
        {missing.length ? <details>
          <AccordionSummary>{missing.length} {missing.length === 1 ? "detail" : "details"} to complete</AccordionSummary>
          <ul className="ml-4 list-disc">
            {missing.map(item => <li key={item.target}>
              <button type="button" className="v6-link min-h-9 text-left" onClick={() => onClarify ? onClarify(item) : focusPublishingField(item.target)}>{item.label}</button>
            </li>)}
          </ul>
        </details> : <p className="py-3 text-petrol">All essential details are ready.</p>}
        <button type="button" className="v6-link action-text min-h-11" onClick={onEditText}>Edit original text</button>
      </div>
      {(review.excerpts.length > 0 || review.overflow) && <details className="text-sm text-ink-muted">
        <AccordionSummary>Review notes from your text</AccordionSummary>
        {review.excerpts.length > 0 && <ul className="ml-4 list-disc space-y-1 break-words">
          {review.excerpts.map(excerpt => <li key={excerpt}>{excerpt}</li>)}
        </ul>}
        {review.overflow && <div>
          <p>The description exceeds the form limit. Review the full draft and shorten it to fit.</p>
          <p className="mt-2 whitespace-pre-wrap break-words">{review.overflow}</p>
        </div>}
      </details>}
    </section>
  );
}

export function focusPublishingField(id: string) {
  const section = document.getElementById(id);
  const control = section?.matches("input, select, textarea, button") ? section
    : section?.querySelector<HTMLElement>("input:not([type=hidden]):not([type=file]), select, textarea, button:not(:disabled)");
  if (control) control.focus();
  else section?.scrollIntoView({ block: "nearest" });
}
