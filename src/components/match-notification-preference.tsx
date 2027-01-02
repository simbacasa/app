"use client";

import { Notification } from "@/components/v6/notification";
import { useId, useState } from "react";
import type { MatchNotificationConnection, MatchNotificationMode } from "@/lib/match-notification-preference";

const choices = [
  ["instant", "As soon as there's a match", "Immediate confirmed matches and a daily digest of strong near matches."],
  ["daily", "Once a day (recommended)", "One summary of new confirmed and strong near matches."],
  ["off", "No notifications", "I’ll explore homes myself."],
] as const;

export function MatchNotificationPreference({ mode, onChange, connection }: {
  mode: MatchNotificationMode | null;
  onChange: (mode: MatchNotificationMode) => void;
  connection?: MatchNotificationConnection;
}) {
  const name = useId();
  return <fieldset className="space-y-2 border-t border-line pt-3">
    <legend className="v6-h2">Keep me in the loop.</legend>
    <p className="text-sm text-ink-muted">We&apos;ll let you know when a home matches your search.</p>
    {choices.map(([value, title, detail]) => <label key={value} className="flex items-start gap-2 py-1 text-sm">
      <input className="mt-1" type="radio" name={name} checked={mode === value} onChange={() => onChange(value)} />
      <span><span className="font-medium">{title}</span> <span className="block text-ink-muted">{detail}</span></span>
    </label>)}
    {mode && mode !== "off" && !connection?.connected && (
      <div className="text-sm">
        <p>Notifications will start once the Telegram bot can message you.</p>
        {connection?.href && <a className="v6-link action-text inline-flex min-h-11 items-center" href={connection.href}
          target="_blank" rel="noopener noreferrer">{connection.label}</a>}
      </div>
    )}
  </fieldset>;
}

export function ManageMatchNotifications({ requestId, initialMode, connection }: {
  requestId: number;
  initialMode: MatchNotificationMode;
  connection: MatchNotificationConnection;
}) {
  const [mode, setMode] = useState(initialMode);
  const [saved, setSaved] = useState(initialMode);
  const [saving, setSaving] = useState(false);
  const [result, setResult] = useState<"saved" | "failed" | null>(null);

  async function save() {
    setSaving(true);
    setResult(null);
    try {
      const response = await fetch(`/api/requests/${requestId}/notifications`, {
        method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ mode }),
      });
      if (!response.ok) throw new Error();
      setSaved(mode);
      setResult("saved");
    } catch {
      setResult("failed");
    } finally {
      setSaving(false);
    }
  }

  return <details className="border-t border-line pt-2">
    <summary className="v6-link action-text inline-flex min-h-11 cursor-pointer items-center">Match notifications</summary>
    <MatchNotificationPreference mode={mode} onChange={setMode} connection={connection} />
    <button className="btn btn-secondary mt-2" type="button" disabled={saving || mode === saved} onClick={save}>
      {saving ? "Saving…" : "Save preference"}
    </button>
    {result && <Notification className="mt-2" tone={result === "saved" ? "success" : "error"}>
      {result === "saved" ? "Notification preference saved." : "Couldn’t save your preference. Please try again."}
    </Notification>}
  </details>;
}
