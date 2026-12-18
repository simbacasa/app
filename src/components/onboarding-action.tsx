"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { RetroError } from "@/components/v6/retro-error";
import { PRINCIPLES } from "@/lib/principles";

type ActionProps =
  | { step: "rules"; code: string | null; resumeHref?: string }
  | { step: "check-group"; code: string | null }
  | { step: "complete"; next: string };

export function OnboardingAction(props: ActionProps) {
  const router = useRouter();
  const [accepted, setAccepted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const label = props.step === "rules" ? "Accept and continue"
    : props.step === "check-group" ? "Check Telegram membership" : "Explore SimbaCasa";

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const body = props.step === "rules" ? { ...props, accepted } : props;
      const response = await fetch("/api/join", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!response.ok) {
        const data = await response.json().catch(() => null);
        setError(data?.error ?? "Couldn’t save that. Try again.");
      } else if (props.step === "complete") {
        window.location.assign(props.next);
        return;
      }
      router.refresh();
    } catch {
      setError("Couldn’t save that. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="mt-6" onSubmit={submit}>
      {props.step === "rules" && (
        <>
          <ol className="space-y-4 border-l border-line-strong pl-4">
            {PRINCIPLES.map(([title, copy]) => (
              <li key={title}>
                <h2 className="display text-lg">{title}</h2>
                <p className="mt-1 text-sm leading-relaxed text-ink-muted">{copy}</p>
              </li>
            ))}
          </ol>
          {props.resumeHref ? (
            <p className="mt-6 text-sm text-ink-muted">You’ve already accepted the House Rules.</p>
          ) : (
            <label className="mt-6 flex min-h-11 cursor-pointer items-center gap-3 border border-petrol bg-background px-3 py-2 text-sm font-medium">
              <input type="checkbox" required checked={accepted} onChange={(e) => setAccepted(e.target.checked)}
                     className="peer sr-only" />
              <span aria-hidden="true"
                    className="grid size-5 shrink-0 place-items-center border border-petrol bg-white text-transparent shadow-[inset_1px_1px_0_var(--color-line-strong)] peer-checked:bg-petrol peer-checked:text-white peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-petrol">
                ✓
              </span>
              I agree to the SimbaCasa House Rules.
            </label>
          )}
        </>
      )}
      {error && <RetroError className="mt-3">{error}</RetroError>}
      {props.step === "rules" && props.resumeHref ? (
        <Link href={props.resumeHref} className="btn btn-primary mt-3 w-full sm:w-auto">Continue</Link>
      ) : <button type="submit" className="btn btn-primary mt-3 w-full sm:w-auto"
              disabled={busy || (props.step === "rules" && !accepted)}>
        {busy ? "One moment…" : label}
      </button>}
    </form>
  );
}
