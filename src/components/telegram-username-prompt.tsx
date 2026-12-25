"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Notification } from "@/components/v6/notification";
import { TelegramIcon } from "@/components/v6/telegram-icon";

type Check = "missing" | "unavailable";

export function TelegramUsernamePrompt({ profile, onVerified, onDraft, initialIssue }: {
  profile?: boolean; onVerified?: () => void; onDraft?: () => void; initialIssue?: Check;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [checked, setChecked] = useState(false);
  const [issue, setIssue] = useState<Check | undefined>(initialIssue);

  async function check() {
    setBusy(true);
    setIssue(undefined);
    try {
      const response = await fetch("/api/profile/telegram-username", { method: "POST" });
      const result = await response.json();
      if (response.ok && result.status === "verified") {
        setChecked(true);
        if (onVerified) onVerified();
        else router.refresh();
        return;
      }
      setIssue(result.status === "missing" ? "missing" : "unavailable");
    } catch {
      setIssue("unavailable");
    } finally {
      setBusy(false);
    }
  }

  if (checked) return null;
  return <Notification tone="action" title={profile ? "Your Telegram username is missing." : "Let's make it easy to connect."}>
    <p>{profile ? "Set one up so other SimbaCasa members can get in touch with you."
      : "You'll need a Telegram username so other members can get in touch with you about your post."}</p>
    <p className="mt-1 text-sm">Set one up in Telegram under Settings → Edit Profile → Username.</p>
    <div className="mt-3 flex flex-wrap gap-2">
      <a href="tg://settings" className="btn btn-primary gap-2"><TelegramIcon />Set up my username</a>
      <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => void check()}>
        {busy ? "Checking Telegram…" : "I've set up my username"}
      </button>
    </div>
    {issue && <p role="status" className="mt-2 text-sm">{issue === "missing"
      ? "We still can't see a username. Check that you saved it on the Telegram account you use for SimbaCasa, then try again."
      : "We couldn't check your username right now. Try again shortly. If it keeps happening, open the SimbaCasa bot in the same Telegram account."}</p>}
    {onDraft && <button type="button" className="v6-link mt-1 min-h-11 text-sm" onClick={onDraft}>Continue with a draft</button>}
  </Notification>;
}
