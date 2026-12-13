"use client";

import { BackChevron, backLinkClass } from "@/components/v6/back-link";
import { RetroError } from "@/components/v6/retro-error";
import { useState, type ReactNode } from "react";
import { signIn } from "@/lib/auth-client";

interface TestMember { id: string; label: string; note: string }

const MESSAGES_EXPLAINED = "simbacasa:telegram-messages-explained";

const telegramError = "We couldn’t connect to Telegram. Please try again in a moment.";

export function SignInForm({ telegram, testMembers, testCodeRequired, next, errorReturn, failed, children }: {
  telegram: boolean;
  testMembers: readonly TestMember[];
  testCodeRequired: boolean;
  next: string;
  errorReturn: string;
  failed: boolean;
  children: ReactNode;
}) {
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
          <h2 id="allow-messages-title" className="v6-h2 text-petrol">Before you continue.</h2>
          <p className="mt-2 text-sm leading-relaxed text-ink-muted">
            On the next screen, please enable <strong>Allow messages</strong>. This is how we'll notify you about your community approval, identity verification and important account updates.
          </p>
          <div className="mt-3 flex items-center justify-between gap-2 border border-line bg-paper px-3 py-2 text-sm">
            <span><span className="text-ink-muted">Example:</span> Allow messages</span>
            <span aria-hidden="true" className="relative inline-block h-5 w-9 shrink-0 rounded-full bg-petrol">
              <span className="absolute top-0.5 right-0.5 h-4 w-4 rounded-full bg-white" />
            </span>
          </div>
          <button type="button" onClick={explainedContinue} disabled={busy} className="btn btn-primary mt-3 w-full gap-2">
            <TelegramIcon />
            Continue to Telegram
          </button>
          <button type="button" onClick={() => setExplaining(false)} disabled={busy}
                  className={backLinkClass}>
            <BackChevron /> Back
          </button>
        </div>
      ) : (
        <button type="button" onClick={startTelegram} disabled={!telegram || busy}
                className="btn btn-primary min-h-11 w-full gap-2">
          <TelegramIcon />
          Continue with Telegram
        </button>
      )}
      {!telegram && (
        <p role="status" className="mt-2 text-sm text-ink-muted">
          {testMembers.length > 0
            ? "Telegram sign-in isn’t set up here. Use a test account below."
            : "Telegram sign-in is unavailable right now. Please try again shortly."}
        </p>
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

function TelegramIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 16 16" width="16" height="16" fill="currentColor" shapeRendering="crispEdges">
            <path d="M13 1h2v3h-1v5h-1v5h-2v-1h-1v-1H8v2H6V9H4V8H1V6h2V5h3V4h3V3h2V2h2zm-2 4H9v1H7v1H5v1h2v1h1v1h2v1h1V8h1V5h1V3h-1v1h-1z" />
          </svg>
  );
}
