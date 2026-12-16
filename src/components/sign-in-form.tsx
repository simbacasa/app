"use client";

import { Notification } from "@/components/v6/notification";
import { TelegramIcon } from "@/components/v6/telegram-icon";

import { BackChevron, backLinkClass } from "@/components/v6/back-link";
import { RetroError } from "@/components/v6/retro-error";
import { useState, type ReactNode } from "react";
import { signIn } from "@/lib/auth-client";

interface TestMember { id: string; label: string; note: string }

const MESSAGES_EXPLAINED = "simbacasa:telegram-messages-explained";

export function SignInForm({ telegram, testMembers, testCodeRequired, next, errorReturn, failed, children, de = false }: {
  telegram: boolean;
  testMembers: readonly TestMember[];
  testCodeRequired: boolean;
  next: string;
  errorReturn: string;
  failed: boolean;
  de?: boolean;
  children: ReactNode;
}) {
  const telegramError = de ? "Die Verbindung zu Telegram hat nicht geklappt. Versuch es bitte noch einmal." : "We couldn’t connect to Telegram. Please try again.";
  const [error, setError] = useState(failed ? telegramError : null);
  const [testError, setTestError] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [explaining, setExplaining] = useState(false);

  /** First time on this device: explain the "Allow messages" switch before Telegram's screen. */
  function startTelegram() {
    let seen = false;
    try { seen = localStorage.getItem(MESSAGES_EXPLAINED) === "1"; } catch { /* private mode */ }
    if (seen) void continueWithTelegram();
    else setExplaining(true);
  }

  function explainedContinue() {
    try { localStorage.setItem(MESSAGES_EXPLAINED, "1"); } catch { /* private mode */ }
    void continueWithTelegram();
  }

  async function continueWithTelegram() {
    setError(null);
    setBusy(true);
    try {
      const result = await signIn.social({
        provider: "telegram", callbackURL: next, errorCallbackURL: errorReturn,
      });
      if (result.error) setError(telegramError);
    } catch {
      setError(telegramError);
    } finally {
      setBusy(false);
    }
  }

  async function signInAsTestMember(userId: string) {
    setTestError(null);
    setBusy(true);
    try {
      const response = await fetch("/api/auth/dev/sign-in", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, ...(testCodeRequired ? { code } : {}) }),
      });
      if (response.ok) {
        window.location.assign(next);
        return;
      }
    } catch {
      // The form shows the same short message for network failures.
    } finally {
      setBusy(false);
    }
    setTestError(testCodeRequired
      ? "We couldn’t open that test account. Check your code and try again."
      : "We couldn’t open that test account. Please try again.");
  }

  return (
    <>
      {explaining ? (
        <div role="region" aria-labelledby="allow-messages-title" className="text-left">
          <h2 id="allow-messages-title" className="v6-h2 text-petrol">{de ? "Bevor du weitermachst." : "Before you continue."}</h2>
          <p className="mt-2 text-sm leading-relaxed text-ink-muted">
            {de ? <>Aktiviere auf der nächsten Seite <strong>Nachrichten erlauben</strong>. So können wir dir Neuigkeiten zu deiner Bewerbung und deinem Konto schicken.</>
              : <>On the next screen, enable <strong>Allow messages</strong>. We’ll use Telegram for updates about your application and account.</>}
          </p>
          <div className="mt-3 flex items-center justify-between gap-2 border border-line bg-paper px-3 py-2 text-sm">
            <span><span className="text-ink-muted">{de ? "Beispiel:" : "Example:"}</span> {de ? "Nachrichten erlauben" : "Allow messages"}</span>
            <span aria-hidden="true" className="relative inline-block h-5 w-9 shrink-0 rounded-full bg-petrol">
              <span className="absolute top-0.5 right-0.5 h-4 w-4 rounded-full bg-white" />
            </span>
          </div>
          <button type="button" onClick={explainedContinue} disabled={busy} className="btn btn-primary mt-3 w-full gap-2">
            <TelegramIcon />
            {de ? "Weiter zu Telegram" : "Continue to Telegram"}
          </button>
          <button type="button" onClick={() => setExplaining(false)} disabled={busy}
                  className={backLinkClass}>
            <BackChevron /> {de ? "Zurück" : "Back"}
          </button>
        </div>
      ) : (
        <button type="button" onClick={startTelegram} disabled={!telegram || busy}
                className="btn btn-primary min-h-11 w-full gap-2">
          <TelegramIcon />
          {de ? "Mit Telegram fortfahren" : "Continue with Telegram"}
        </button>
      )}
      {!telegram && (
        <Notification tone={testMembers.length > 0 ? "info" : "error"} announce="off" className="mt-2 text-left">
          {testMembers.length > 0
            ? "Telegram sign-in isn’t set up here. Use a test account below."
            : (de ? "Die Telegram-Anmeldung ist gerade nicht verfügbar. Versuch es bitte später noch einmal." : "Telegram sign-in is unavailable right now. Please try again shortly.")}
        </Notification>
      )}
      {error && telegram && <RetroError className="mt-3 text-left">{error}</RetroError>}

      {children}

      {testMembers.length > 0 && (
        <details open={!telegram} className="mt-8 border-t border-line pt-2 text-left">
          <summary className="min-h-11 cursor-pointer py-3 font-retro text-xl text-petrol">Test accounts</summary>
          {testCodeRequired && (
            <>
              <p className="mt-1 text-sm leading-relaxed text-ink-muted">Enter the test access code and choose an account to continue.</p>
              <label className="label mt-4" htmlFor="test-code">Test access code</label>
              <input id="test-code" type="password" className="field" value={code}
                     maxLength={200} autoComplete="off" onChange={(e) => setCode(e.target.value)} />
            </>
          )}
          {testError && <RetroError className="mt-3">{testError}</RetroError>}
          <div className="mt-3 space-y-2">
            {testMembers.map((member) => (
              <button key={member.id} type="button" onClick={() => signInAsTestMember(member.id)}
                      disabled={busy || (testCodeRequired && !code)} className="btn btn-secondary w-full flex-wrap !justify-between gap-y-1 !text-left">
                <span>{member.label}</span>
                <span className="text-xs text-ink-muted">{member.note}</span>
              </button>
            ))}
          </div>
        </details>
      )}
    </>
  );
}
