"use client";

import Link from "next/link";
import { useState, useRef } from "react";
import { useRouter } from "next/navigation";
import { RetroError } from "@/components/v6/retro-error";
import { BackChevron } from "@/components/v6/back-link";
import { APPLICATION_MOTIVATION_MAX, type ApplicationProfile } from "@/lib/application-profile";
import { PROFILE_ANSWER_MAX, profilePromptKeys, profilePrompts, type ProfileAnswers, type ProfilePromptKey } from "@/lib/profile-prompts";
import { normaliseApplicationSocialLink } from "@/lib/social-link";
import { AvatarPicker } from "./avatar-picker";
import { OnboardingStage } from "./onboarding-steps";

const prompts = [
  ["Let’s start with your name.", "This is the name other members will see."],
  ["What brought you here?", "Tell us a little about yourself and why you’d like to join. Only the SimbaCasa team can see your answer."],
  ["Share a social profile.", "Paste a social profile link, like Instagram, TikTok or LinkedIn. Still on MySpace? Respect. You can add it to your public profile later if you’d like other members to see it."],
  ["Add a profile photo.", "It’s optional. You can always change your photo later."],
  ["Make your profile yours.", "Choose one question to answer. Other members can see it on your profile, and you can edit it later."],
] as const;

export function JoinForm({
  code, resumeHref, defaultName, defaultImage, defaultApplication, defaultProfileAnswers,
}: {
  code: string | null;
  resumeHref?: string;
  defaultName: string | null;
  defaultImage: string | null;
  defaultApplication: ApplicationProfile | null;
  defaultProfileAnswers: ProfileAnswers;
}) {
  const router = useRouter();
  const heading = useRef<HTMLHeadingElement>(null);
  const [step, setStep] = useState(0);
  const [name, setName] = useState(defaultName ?? "");
  const [motivation, setMotivation] = useState(defaultApplication?.motivation ?? "");
  const [link, setLink] = useState(defaultApplication?.socialUrl ?? "");
  const [noLink, setNoLink] = useState(defaultApplication?.socialUrl === null);
  const [prompt, setPrompt] = useState<ProfilePromptKey>("perfectSunday");
  const [answerEdits, setAnswerEdits] = useState<ProfileAnswers>({});
  const answer = answerEdits[prompt] ?? defaultProfileAnswers[prompt] ?? "";
  const [avatarKey, setAvatarKey] = useState<string | null | undefined>();
  const [uploading, setUploading] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const last = step === prompts.length - 1;
  const [title, hint] = prompts[step];

  function showStep(index: number) {
    setError(null);
    setStep(index);
    requestAnimationFrame(() => heading.current?.focus());
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (sending || uploading) return;
    if (step === 0 && !name.trim()) {
      setError("Enter the name you’d like us to use.");
      return;
    }
    if (step === 1 && !motivation.trim()) {
      setError("Tell us a little about what brought you here.");
      return;
    }
    if (step === 2) {
      const social = normaliseApplicationSocialLink(link);
      if (!noLink && ("error" in social || !social.url)) {
        setError("error" in social ? social.error : "Add a link or choose to continue without one.");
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
          step: "profile", code, name, avatarKey,
          application: { motivation, socialUrl: noLink ? null : link },
          profileAnswer: answerEdits[prompt]?.trim() ? { prompt, answer: answerEdits[prompt] } : undefined,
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
      <OnboardingStage>Your profile · {step + 1} of {prompts.length}</OnboardingStage>
      <h1 className="v6-h1" ref={heading} tabIndex={-1}>{title}</h1>
      <p className="mt-3 text-body text-ink-muted" id="join-hint">{hint}</p>
      <form className="mt-6 space-y-5" onSubmit={submit}>
        {step === 0 && (
          <div>
            <label className="sr-only" htmlFor="join-name">Your name</label>
            <input id="join-name" className="field" autoComplete="nickname" aria-describedby="join-hint"
                   value={name} maxLength={80} required onChange={(event) => setName(event.target.value)} />
          </div>
        )}
        {step === 1 && (
          <div>
            <label className="sr-only" htmlFor="join-motivation">{title}</label>
            <textarea id="join-motivation" className="field min-h-28" value={motivation}
                      aria-describedby="join-hint" maxLength={APPLICATION_MOTIVATION_MAX} required
                      onChange={(event) => setMotivation(event.target.value)} />
          </div>
        )}
        {step === 2 && (
          <div className="space-y-3">
            <div>
              <label htmlFor="join-social" className="sr-only">Profile link</label>
              <input id="join-social" className="field disabled:opacity-60" type="text" inputMode="url"
                     autoCapitalize="none" aria-describedby="join-hint" value={link} maxLength={200} disabled={noLink}
                     onChange={(event) => setLink(event.target.value)} placeholder="Paste your profile link" />
            </div>
            <label className="flex min-h-11 cursor-pointer items-center gap-3 border border-line-strong px-3 py-2 has-[:checked]:border-petrol has-[:checked]:bg-petrol-tint">
              <input type="checkbox" checked={noLink} onChange={(event) => setNoLink(event.target.checked)}
                     className="size-4 accent-petrol" />
              I don’t have a link to share
            </label>
          </div>
        )}
        <div hidden={step !== 3}>
          <AvatarPicker name={name} initialImage={defaultImage}
                        onChange={setAvatarKey} onError={setError} onUploading={setUploading} />
        </div>
        {last && (
          <div className="space-y-3">
            <div>
              <label className="label" htmlFor="join-profile-prompt">Choose a question</label>
              <div className="relative">
                <select id="join-profile-prompt" className="field w-full cursor-pointer appearance-none !rounded-none !border-petrol !pr-14" value={prompt}
                        onChange={(event) => setPrompt(event.target.value as ProfilePromptKey)}>
                  {profilePromptKeys.map((key) => <option key={key} value={key}>{profilePrompts[key]}</option>)}
                </select>
                <span aria-hidden="true" className="pointer-events-none absolute inset-y-px right-px grid w-11 place-items-center border-l border-petrol bg-petrol-tint text-petrol shadow-[inset_1px_1px_0_var(--color-surface),inset_-2px_-2px_0_var(--color-line-strong)]">
                  <svg viewBox="0 0 16 16" width="16" height="16" fill="currentColor" shapeRendering="crispEdges">
                    <path d="M3 6h10v2h-2v2H9v2H7v-2H5V8H3z" />
                  </svg>
                </span>
              </div>
            </div>
            <label className="sr-only" htmlFor="join-profile-answer">{profilePrompts[prompt]}</label>
            <textarea id="join-profile-answer" className="field min-h-28" value={answer}
                      aria-describedby="join-hint" maxLength={PROFILE_ANSWER_MAX} placeholder="Your answer (optional)"
                      onChange={(event) => setAnswerEdits({ ...answerEdits, [prompt]: event.target.value })} />
          </div>
        )}
        {step === 0 && !resumeHref && (
          <p className="text-sm text-ink-muted">After your profile, you’ll read the House Rules and verify your identity.</p>
        )}
        {error && <RetroError title={step === 2 ? "Check your profile link" : undefined}>{error}</RetroError>}
        <div className="flex flex-wrap items-center justify-between gap-3">
          {step > 0 && (
            <button type="button" className="btn btn-secondary gap-1" disabled={sending || uploading}
                    onClick={() => showStep(step - 1)}>
              <BackChevron />
              Back
            </button>
          )}
          {step === 0 && resumeHref && <Link href={resumeHref} className="btn btn-secondary">Cancel</Link>}
          <button type="submit" className="btn btn-primary ml-auto" disabled={sending || uploading}>
            {sending ? "Saving…" : !last ? "Continue" : !answer.trim() ? "Skip for now"
              : resumeHref ? "Save and continue" : "Continue to House Rules"}
          </button>
        </div>
      </form>
    </>
  );
}
