"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ContactUs } from "@/components/contact-us";
import { Notification } from "@/components/v6/notification";
import { TelegramIcon } from "@/components/v6/telegram-icon";

type Check = "missing" | "unavailable";

/** Opens Telegram's username screen. Apps that don't know this path open the nearest settings page. */
const USERNAME_SETTINGS = "tg://settings/edit/username";

export function TelegramUsernamePrompt({ profile, onVerified, onDraft, initialIssue }: {
  profile?: boolean; onVerified?: () => void; onDraft?: () => void; initialIssue?: Check;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [checked, setChecked] = useState(false);
  const [issue, setIssue] = useState<Check | undefined>(initialIssue);
  const [openedTelegram, setOpenedTelegram] = useState(false);
  const checking = useRef(false);

  /** `quiet` is for the check on return from Telegram: someone may just be rereading the steps, so only success shows. */
  const check = useCallback(async (quiet = false) => {
    if (checking.current) return;
    checking.current = true;
    setBusy(true);
    let found: Check | "verified" = "unavailable";
    try {
      const response = await fetch("/api/profile/telegram-username", { method: "POST" });
      const result = await response.json();
      if (response.ok && result.status === "verified") found = "verified";
      else if (result.status === "missing") found = "missing";
    } catch {
      // No answer counts as unavailable.
    }
    checking.current = false;
    setBusy(false);
    if (found === "verified") {
      setChecked(true);
      if (onVerified) onVerified();
      else router.refresh();
    } else if (!quiet) setIssue(found);
  }, [onVerified, router]);

  useEffect(() => {
    if (!openedTelegram || checked) return;
    const returned = () => { if (!document.hidden) void check(true); };
    // Telegram on a computer covers the page without hiding it, so focus counts as coming back too.
    window.addEventListener("focus", returned);
    document.addEventListener("visibilitychange", returned);
    return () => {
      window.removeEventListener("focus", returned);
      document.removeEventListener("visibilitychange", returned);
    };
  }, [check, checked, openedTelegram]);

  if (checked) return null;
  const title = issue === "missing" ? "We still can't see a username."
    : issue === "unavailable" ? "We couldn't check your username."
      : profile ? "Your Telegram username is missing." : "Let's make it easy to connect.";
  return <Notification tone={issue ? "error" : "action"} announce="polite" title={title}>
    {issue === "unavailable"
      ? <p>Telegram didn't give us an answer. Try again in a moment. If that doesn't help, sign out of SimbaCasa and sign in again.</p>
      : <>
        <p>{issue ? "Other members need it to get in touch with you. Is it saved on the Telegram account you use for SimbaCasa?"
          : profile ? "Set one up so other SimbaCasa members can get in touch with you."
            : "You'll need a Telegram username so other members can get in touch with you about your post."}</p>
        <p className="mt-1 text-sm">{issue ? "You'll find it" : "Set one up"} in Telegram under Settings → Edit Profile → Username.</p>
      </>}
    <div className="mt-3 flex flex-wrap gap-2">
      <a href={USERNAME_SETTINGS} className="btn btn-primary gap-2" onClick={() => setOpenedTelegram(true)}><TelegramIcon />Set up my username</a>
      <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => void check()}>
        {busy ? "Checking Telegram…" : issue ? "Check again" : "I've set up my username"}
      </button>
    </div>
    {issue && <div className="mt-1 text-sm">Still stuck? <ContactUs topic="technical" /></div>}
    {onDraft && <button type="button" className="v6-link action-text mt-1 min-h-11 text-sm" onClick={onDraft}>Continue with a draft</button>}
  </Notification>;
}
