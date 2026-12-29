"use client";

import { Notification } from "@/components/v6/notification";
import { TelegramIcon } from "@/components/v6/telegram-icon";

import { BackChevron, backLinkClass } from "@/components/v6/back-link";
import { RetroError } from "@/components/v6/retro-error";
import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { signIn } from "@/lib/auth-client";
import { inTelegramBrowser, signInInTelegramBrowser } from "@/lib/telegram-browser-sign-in";

interface TestMember { id: string; label: string; note: string }

export function SignInForm({ telegram, testMembers, testCodeRequired, next, errorReturn, failed, children, de = false, explainMessages = false, autoStart = false, connectLabel, testAccountsClosed = false }: {
  telegram: boolean;
  testMembers: readonly TestMember[];
  testCodeRequired: boolean;
  next: string;
  errorReturn: string;
  failed: boolean;
  de?: boolean;
  explainMessages?: boolean;
  autoStart?: boolean;
  connectLabel?: string;
  testAccountsClosed?: boolean;
  children: ReactNode;
}) {
  const telegramError = de ? "Die Verbindung zu Telegram hat nicht geklappt. Versuch es bitte noch einmal." : "We couldn’t connect to Telegram. Please try again.";
  const [error, setError] = useState(failed ? telegramError : null);
  const [testError, setTestError] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const codeId = useId();
  const [busy, setBusy] = useState(false);
  const [stuck, setStuck] = useState(false);
  const [explaining, setExplaining] = useState(false);
  const started = useRef(false);

  function startTelegram() {
    if (explainMessages) setExplaining(true);
    else void continueWithTelegram();
  }

  const continueWithTelegram = useCallback(async () => {
    setError(null);
    setStuck(false);
    setBusy(true);
    let slow: number | undefined;
    try {
      if (inTelegramBrowser()) {
        // Telegram gives no sign when its question doesn't open, so offer another way after a while.
        slow = window.setTimeout(() => { setStuck(true); setBusy(false); }, 8_000);
        const outcome = await signInInTelegramBrowser();
        if (outcome === "signed-in") {
          window.location.assign(next);
          return;
        }
        if (outcome === "failed") setError(telegramError);
        if (outcome !== "unsupported") return;
      }
      const result = await signIn.social({
        provider: "telegram", callbackURL: next, errorCallbackURL: errorReturn,
      });
      if (result.error) setError(telegramError);
    } catch {
      setError(telegramError);
    } finally {
      window.clearTimeout(slow);
      setBusy(false);
    }
  }, [next, errorReturn, telegramError]);

  useEffect(() => {
    if (!autoStart || !telegram || started.current) return;
    started.current = true;
    void continueWithTelegram();
  }, [autoStart, telegram, continueWithTelegram]);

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
        <div role="region" aria-labelledby={`${codeId}-messages`} className="text-left">
          <h2 id={`${codeId}-messages`} className="v6-h2 text-petrol">{de ? "Bleib in Kontakt." : "Stay connected."}</h2>
          <p className="mt-2 text-sm leading-relaxed text-ink-muted">
            {de ? <>Aktiviere auf der nächsten Seite <strong>Nachrichten erlauben</strong>. So können wir dir Neuigkeiten zu deiner Bewerbung und deinem Konto schicken.</>
              : <>Please enable <strong>Allow messages</strong> on the next screen so we can keep you updated about your application and account.</>}
          </p>
          <button type="button" onClick={continueWithTelegram} disabled={busy} className="btn btn-primary mt-3 w-full gap-2">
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
          {connectLabel ?? (de ? "Mit Telegram fortfahren" : "Continue with Telegram")}
        </button>
      )}
      {!telegram && (
        <Notification tone={testMembers.length > 0 ? "info" : "error"} announce="off" className="mt-2 text-left">
          {testMembers.length > 0
            ? "Telegram sign-in isn’t set up here. Use a test account below."
            : (de ? "Die Telegram-Anmeldung ist gerade nicht verfügbar. Versuch es bitte später noch einmal." : "Telegram sign-in is unavailable right now. Please try again shortly.")}
        </Notification>
      )}
      {stuck && !error && <Notification tone="info" className="mt-3 text-left">
        {de ? "Passiert nichts? Öffne diese Seite in deinem normalen Browser, zum Beispiel Safari oder Chrome, und melde dich dort an."
          : "Nothing happening? Open this page in your usual browser, such as Safari or Chrome, and sign in there."}
      </Notification>}
      {error && telegram && <RetroError className="mt-3 text-left">{error}</RetroError>}

      {children}

      {testMembers.length > 0 && (
        <details open={!telegram && !testAccountsClosed} className="mt-8 border-t border-line pt-2 text-left">
          <summary className="min-h-11 cursor-pointer py-3 font-retro text-xl text-petrol">Test accounts</summary>
          {testCodeRequired && (
            <>
              <p className="mt-1 text-sm leading-relaxed text-ink-muted">Enter the test access code and choose an account to continue.</p>
              <label className="label mt-4" htmlFor={codeId}>Test access code</label>
              <input id={codeId} type="password" className="field" value={code}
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
