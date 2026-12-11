"use client";

import { useId, useRef, useState } from "react";
import { RetroError } from "@/components/v6/retro-error";

export type ClarificationItem = { label: string; target: string; step: 0 | 1 };

export function AIPublishingInput<Draft extends { description: string; reviewExcerpts: string[] }>({ kind, descriptionLimit, onDraft, missing = [], onClarify, onManual }: {
  kind: "offer" | "search";
  descriptionLimit: number;
  onDraft: (draft: Draft) => void;
  onManual?: () => void;
  missing?: ClarificationItem[];
  onClarify?: (item: ClarificationItem) => void;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [post, setPost] = useState("");
  const [busy, setBusy] = useState(false);
  const [review, setReview] = useState<{ excerpts: string[]; overflow: string | null } | null>(null);
  const done = review !== null;
  const [error, setError] = useState<string | null>(null);

  const pending = useRef(false);

  async function run() {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/listings/draft", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ post, kind }),
      });
      const body = (await response.json().catch(() => ({}))) as { draft?: Draft; error?: string };
      if (!response.ok || !body.draft) {
        setError(body.error ?? "We couldn't organise your text this time. Try again or fill in the details yourself.");
        return;
      }
      onDraft(body.draft);
      setReview({
        excerpts: body.draft.reviewExcerpts ?? [],
        overflow: body.draft.description.length > descriptionLimit ? body.draft.description : null,
      });
      setOpen(false);
    } catch {
      setError("We couldn't organise your text this time. Try again or fill in the details yourself.");
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  if (!open) {
    return (
      <section className="border border-line bg-paper p-4 flex items-center justify-between gap-3 flex-wrap">
        <div>
          <p className="font-medium">{done ? "Your post is taking shape." : "Already have a text?"}</p>
          <p className="text-sm text-ink-soft mt-0.5">
            {done
              ? "Review the details below and fill in anything that’s missing."
              : kind === "offer" ? "Paste an existing post or describe your home in your own words." : "Paste an existing post or describe what you’re looking for."}
          </p>
        </div>
        <button type="button" onClick={() => setOpen(true)} className="btn btn-primary">
          {done ? "Try another post" : "Write or paste a text"}
        </button>
        {onManual && <button type="button" className="btn btn-secondary" onClick={onManual}>Enter details manually</button>}
        {review && (review.excerpts.length > 0 || review.overflow) && (
          <div className="w-full space-y-2 border-t border-line pt-3">
            <h3 className="font-retro text-xl text-petrol">Review these details.</h3>
            {review.excerpts.length > 0 && <>
              <p className="text-sm text-ink-soft">
                These details don’t fit a form field or need confirmation. Check them in your description before publishing.
              </p>
              <ul className="list-disc space-y-1 break-words pl-5 text-sm text-ink-soft">
                {review.excerpts.map((excerpt) => <li key={excerpt}>{excerpt}</li>)}
              </ul>
            </>}
            {review.overflow && <details className="text-sm text-ink-soft">
              <summary className="cursor-pointer">The description exceeds the form limit. Review the full draft and shorten it to fit.</summary>
              <p className="mt-2 whitespace-pre-wrap break-words">{review.overflow}</p>
            </details>}
          </div>
        )}
        {done && missing.length > 0 && <div className="w-full border-t border-line pt-3">
          <h3 className="font-retro text-xl text-petrol">Just a few more details.</h3>
          <ul className="list-disc space-y-1 pl-5 text-sm text-ink-soft">
            {missing.map((item) => <li key={item.target}>
              <button type="button" className="v6-link min-h-11 text-left" onClick={() => {
                if (onClarify) onClarify(item);
                else focusPublishingField(item.target);
              }}>{item.label}</button>
            </li>)}
          </ul>
        </div>}
      </section>
    );
  }

  return (
    <section className="border border-line bg-paper p-4 space-y-3" aria-busy={busy}>
      <label className="label" htmlFor={id}>{kind === "offer" ? "Tell us about your home." : "Tell us what you’re looking for."}</label>
      <textarea suppressHydrationWarning id={id} rows={8} maxLength={6000} className="field resize-y" value={post}
                onChange={(e) => setPost(e.target.value)}
                placeholder="Paste the whole post, with the dates and the price." />
      <p className="text-xs text-ink-faint">
        Anthropic’s Claude processes this text to organise your listing. Leave out exact addresses, contact details, identity documents and bank details. You can review and change everything before publishing.
      </p>
      {busy && <p role="status" className="font-retro text-petrol">Organising your details…</p>}
      {error && <RetroError>{error}</RetroError>}
      <div className="flex flex-wrap justify-end gap-2">
        <button type="button" onClick={() => { setOpen(false); onManual?.(); }} disabled={busy} className="btn btn-secondary">Enter details manually</button>
        <button type="button" onClick={run} disabled={busy || post.trim().length < 20} className="btn btn-primary">
          Prepare my post
        </button>
      </div>
    </section>
  );
}

export function focusPublishingField(id: string) {
  const section = document.getElementById(id);
  const control = section?.matches("input, select, textarea, button") ? section
    : section?.querySelector<HTMLElement>("input:not([type=hidden]):not([type=file]), select, textarea, button");
  if (control) control.focus();
  else section?.scrollIntoView({ block: "nearest" });
}
