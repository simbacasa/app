"use client";

import { useRef, useState, type FormEvent } from "react";
import { botCheckToken } from "@/lib/bot-check-browser";
import { signIn } from "@/lib/auth-client";
import { inTelegramBrowser, signInInTelegramBrowser } from "@/lib/telegram-browser-sign-in";
import type { SharedPostKind } from "@/lib/shared-posts";
import { HelloScene } from "./hello-scene";
import { backLinkClass, BackChevron } from "./v6/back-link";
import { RetroDialog } from "./v6/retro-dialog";
import { RetroError } from "./v6/retro-error";
import { TelegramIcon } from "./v6/telegram-icon";

type Step = "choose" | "email" | "telegram" | "sent" | "check-email";

/** Ask the member behind a post for an invitation, with a Telegram account or by email. */
export function RequestPostInvitation({ kind, postId, telegram, asking, returned }: {
  kind: SharedPostKind; postId: number; telegram: boolean;
  /** The Telegram account they are signed in with. */
  asking?: { name: string; handle: string | null };
  /** Back from Telegram's sign-in. */
  returned?: "signed-in" | "failed";
}) {
  const start: Step = asking ? "telegram" : telegram ? "choose" : "email";
  const failed = returned === "failed" && !asking;
  const [open, setOpen] = useState(Boolean(asking && returned) || failed);
  const [step, setStep] = useState<Step>(start);
  const checkBox = useRef<HTMLDivElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(failed ? "We couldn’t connect to Telegram. Please try again." : "");

  function go(next: Step) {
    setError("");
    setStep(next);
  }

  async function connectTelegram() {
    setBusy(true);
    setError("");
    const here = `/share/${kind}/${postId}`;
    let slow: number | undefined;
    try {
      if (inTelegramBrowser()) {
        // Telegram gives no sign when its question doesn't open, so offer another way after a while.
        slow = window.setTimeout(() => {
          setError("Nothing happening? Ask by email or open this page in your usual browser.");
          setBusy(false);
        }, 8_000);
        const outcome = await signInInTelegramBrowser();
        if (outcome === "signed-in") return window.location.assign(`${here}?ask=1`);
        if (outcome === "failed") throw new Error();
        if (outcome === "declined") return setBusy(false);
      }
      const result = await signIn.social({ provider: "telegram", callbackURL: `${here}?ask=1`, errorCallbackURL: `${here}?ask=failed` });
      if (result.error) throw new Error();
    } catch {
      setError("We couldn’t connect to Telegram. Please try again.");
      setBusy(false);
    } finally {
      window.clearTimeout(slow);
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = Object.fromEntries(new FormData(event.currentTarget));
    setBusy(true);
    setError("");
    try {
      // Only by email: Telegram already knows who is asking.
      const botCheck = step === "email" ? await botCheckToken(checkBox.current) : undefined;
      const result = await fetch("/api/shared-invitations", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, kind, postId, botCheck, ...(step === "telegram" ? { with: "telegram" } : {}) }),
      });
      if (!result.ok) throw new Error((await result.json()).error);
      setStep(step === "telegram" ? "sent" : "check-email");
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Couldn’t send your request.");
    } finally { setBusy(false); }
  }

  const done = step === "sent" || step === "check-email";
  const note = <label className="block"><span className="label">A little note</span>
    <textarea rows={4} className="field" name="note" required maxLength={600} placeholder="Who are you, and what brings you here?" /></label>;
  const problem = error && <RetroError>{error}</RetroError>;

  return <>
    <button type="button" className="btn btn-primary" aria-haspopup="dialog" onClick={() => { if (!done) go(start); setOpen(true); }}>Request an invitation</button>
    {open && <RetroDialog title="Request an invitation" writing={step === "email" || step === "telegram"} lockScroll onClose={() => { if (!busy) setOpen(false); }} busy={busy}>
      {/* By email, the request only goes out once they open our link. */}
      <HelloScene sent={step === "sent"} />
      {step === "choose" && <div className="space-y-5">
        <h2 className="v6-h2">How would you like to ask?</h2>
        {problem}
        <div className="space-y-2">
          <button type="button" className="btn btn-primary w-full gap-2" disabled={busy} onClick={() => void connectTelegram()}><TelegramIcon /> Ask with Telegram</button>
          <p className="text-sm">The member sees your Telegram name, photo and username, so they can write to you. Please turn on <strong>Allow messages</strong> on the next screen. Then we can tell you when you’re invited.</p>
        </div>
        <div className="space-y-2">
          <button type="button" className="btn btn-secondary w-full" disabled={busy} onClick={() => go("email")}>Ask by email</button>
          <p className="text-sm">The member sees your first name and email address.</p>
        </div>
      </div>}
      {step === "telegram" && <form onSubmit={submit} className="space-y-3">
        <h2 className="v6-h2">Say hello.</h2>
        <p>You’re asking as <strong>{asking?.name}</strong>{asking?.handle ? ` (${asking.handle})` : ""}. The member sees your Telegram name{asking?.handle ? ", photo and username" : " and photo"}.</p>
        {note}
        {problem}
        <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? "Sending…" : "Send request"}</button>
      </form>}
      {step === "email" && <form onSubmit={submit} className="space-y-3">
        <h2 className="v6-h2">Say hello.</h2>
        <p>The member sees your first name, email address and note.</p>
        <label className="block"><span className="label">First name</span><input className="field" name="firstName" required autoComplete="given-name" maxLength={64} /></label>
        <label className="block"><span className="label">Email address</span><input type="email" className="field" name="email" required autoComplete="email" maxLength={254} /></label>
        {note}
        <div ref={checkBox} />
        {problem}
        <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? "Sending…" : "Continue"}</button>
        {telegram && <div><button type="button" className={backLinkClass} disabled={busy} onClick={() => go("choose")}><BackChevron /> Back</button></div>}
      </form>}
      {step === "sent" && <div role="status" className="space-y-2"><h2 className="v6-h2">Request sent.</h2>
        <p>If they invite you, we’ll message you on Telegram. You can also look here again at any time.</p></div>}
      {step === "check-email" && <div role="status" className="space-y-2"><h2 className="v6-h2">Check your email.</h2>
        <p>Open the link in our email to send your request.</p></div>}
    </RetroDialog>}
  </>;
}
