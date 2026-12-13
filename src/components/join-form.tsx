"use client";

import Link from "next/link";
import { useState, useRef } from "react";
import { useRouter } from "next/navigation";
import { RetroError } from "@/components/v6/retro-error";
import { BackChevron, backLinkClass } from "@/components/v6/back-link";
import { APPLICATION_MOTIVATION_MAX, type ApplicationProfile } from "@/lib/application-profile";
import { normaliseApplicationSocialLink } from "@/lib/social-link";
import { OnboardingStage } from "./onboarding-steps";

const prompts = [
  ["Let’s start with your name.", "This is the name other members will see."],
  ["What brought you here?", "Tell us a little about yourself and why you’d like to join. Only the SimbaCasa team can see your answer."],
  ["Share a social profile.", "Paste a social profile link, like Instagram, TikTok or LinkedIn. Still on MySpace? Respect. You can add it to your member profile later if you’d like other members to see it."],
] as const;

export function JoinForm({
  code, resumeHref, defaultName, defaultApplication,
}: {
  code: string | null;
  resumeHref?: string;
  defaultName: string | null;
  defaultApplication: ApplicationProfile | null;
}) {
  const router = useRouter();
  const heading = useRef<HTMLHeadingElement>(null);
  const [step, setStep] = useState(resumeHref ? prompts.length - 1 : 0);
  const [name, setName] = useState(defaultName ?? "");
  const [motivation, setMotivation] = useState(defaultApplication?.motivation ?? "");
  const [link, setLink] = useState(defaultApplication?.socialUrl ?? "");
  const [noLink, setNoLink] = useState(defaultApplication?.socialUrl === null);
  const [sending, setSending] = useState(false);
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const inlineError = fieldError && <p id="join-field-error" role="alert" className="field-validation-message">{fieldError}</p>;
  const last = step === prompts.length - 1;
  const [title, hint] = prompts[step];

  function showStep(index: number) {
    setError(null);
    setFieldError(null);
    setStep(index);
    requestAnimationFrame(() => heading.current?.focus());
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (sending) return;
    if (step === 0 && !name.trim()) {
      setFieldError("Enter the name you’d like us to use.");
      return;
    }
    if (step === 1 && !motivation.trim()) {
      setFieldError("Tell us a little about what brought you here.");
      return;
    }
    if (step === 2) {
      const social = normaliseApplicationSocialLink(link);
      if (!noLink && ("error" in social || !social.url)) {
        setFieldError("error" in social ? social.error : "Add a link or choose to continue without one.");
        return;
      }
    }
    if (!last) {
      showStep(step + 1);
      return;
    }

    setSending(true);
    setError(null);
    try {
      const response = await fetch("/api/join", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          step: "profile", code, name,
          application: { motivation, socialUrl: noLink ? null : link },
        }),
      });
      if (!response.ok) {
        const body = await response.json().catch(() => null);
        setError(body?.error ?? "We couldn’t save your answers. Try again.");
        return;
      }
      if (resumeHref) router.replace(resumeHref);
      else router.refresh();
    } catch {
      setError("We couldn’t save your answers. Try again.");
    } finally {
      setSending(false);
    }
  }

  return (
    <>
      <OnboardingStage>Your introduction · {step + 1} of {prompts.length}</OnboardingStage>
      <h1 className="v6-h1" ref={heading} tabIndex={-1}>{title}</h1>
      <p className="mt-3 text-body text-ink-muted" id="join-hint">{hint}</p>
      <form className="mt-6 space-y-5" onSubmit={submit}>
        {step === 0 && (
          <div>
            <label className="sr-only" htmlFor="join-name">Your name</label>
            <input id="join-name" className="field" autoComplete="nickname" aria-describedby={fieldError ? "join-hint join-field-error" : "join-hint"} aria-invalid={Boolean(fieldError)}
                   value={name} maxLength={80} required onChange={(event) => { setName(event.target.value); setFieldError(null); }} />
            {inlineError}
          </div>
        )}
        {step === 1 && (
          <div>
            <label className="sr-only" htmlFor="join-motivation">{title}</label>
            <textarea id="join-motivation" className="field min-h-28" value={motivation}
                      aria-describedby={fieldError ? "join-hint join-field-error" : "join-hint"} aria-invalid={Boolean(fieldError)} maxLength={APPLICATION_MOTIVATION_MAX} required
                      onChange={(event) => { setMotivation(event.target.value); setFieldError(null); }} />
            {inlineError}
          </div>
        )}
        {step === 2 && (
          <div className="space-y-3">
            <div>
              <label htmlFor="join-social" className="sr-only">Profile link</label>
              <input id="join-social" className="field disabled:opacity-60" type="text" inputMode="url"
                     autoCapitalize="none" aria-describedby={fieldError ? "join-hint join-field-error" : "join-hint"} aria-invalid={Boolean(fieldError)} value={link} maxLength={200} disabled={noLink}
                     onChange={(event) => { setLink(event.target.value); setFieldError(null); }} placeholder="Paste your profile link" />
              {inlineError}
            </div>
            <label className="flex min-h-11 cursor-pointer items-center gap-3 border border-line-strong px-3 py-2 has-[:checked]:border-petrol has-[:checked]:bg-petrol-tint">
              <input type="checkbox" checked={noLink} onChange={(event) => { setNoLink(event.target.checked); setFieldError(null); }}
                     className="size-4 accent-petrol" />
              I don’t have a link to share
            </label>
          </div>
        )}
        {step === 0 && !resumeHref && (
          <p className="text-sm text-ink-muted">After your introduction, you’ll read the House Rules and verify your identity.</p>
        )}
        {error && <RetroError title={step === 2 ? "Check your profile link" : undefined}>{error}</RetroError>}
        <div className="flex flex-wrap items-center justify-between gap-3">
          {step > 0 && (
            <button type="button" className={backLinkClass} disabled={sending}
                    onClick={() => showStep(step - 1)}>
              <BackChevron />
              Back
            </button>
          )}
          {step === 0 && resumeHref && <Link href={resumeHref} className="btn btn-secondary">Cancel</Link>}
          <button type="submit" className="btn btn-primary ml-auto" disabled={sending}>
            {sending ? "Saving…" : !last ? "Continue"
              : resumeHref ? "Save and continue" : "Continue to House Rules"}
          </button>
        </div>
      </form>
    </>
  );
}
