"use client";

import { useEffect, useId, useState, type FormEvent } from "react";
import { SEARCH_ALERT_CONSENT, selectedNotificationChannels, type MatchNotificationMode, type MatchNotificationTransport, type MatchNotificationSelection } from "@/lib/match-notification-preference";

export type SearchAlertChoice = { mode: MatchNotificationMode | null; transport: MatchNotificationSelection | null };
export type SearchAlertOptions = Record<MatchNotificationTransport, boolean> & { membership: boolean; telegramLinked?: boolean };

/** Asks again when someone returns from the tab where they connected Telegram or paid. */
function useSearchAlertStatus(waiting: boolean, onStatus?: (status: SearchAlertOptions) => void) {
  useEffect(() => {
    if (!waiting || !onStatus) return;
    let active = true;
    async function check() {
      try {
        const response = await fetch("/api/publishing/entry?kind=search&section=search-alert-status");
        if (!response.ok) return;
        const status = await response.json() as SearchAlertOptions;
        if (active) onStatus?.(status);
      } catch {
        // The member can still use what they have, or reload.
      }
    }
    window.addEventListener("focus", check);
    return () => { active = false; window.removeEventListener("focus", check); };
  }, [waiting, onStatus]);
}

/** What someone without a membership sees instead of the settings. */
export function SearchAlertInvitation({ paused = false, onStatus }: {
  paused?: boolean; onStatus?: (status: SearchAlertOptions) => void;
}) {
  const [visited, setVisited] = useState(false);
  useSearchAlertStatus(visited, onStatus);
  return <div className="space-y-2">
    <p className="text-sm">{paused
      ? "Your alerts are paused because your membership has ended. They start again when you renew."
      : "Let the homes come to you. With a SimbaCasa membership, you get an email or Telegram message when a new home matches your search."}</p>
    <a className="v6-link inline-flex min-h-11 items-center" href="/membership" target="_blank" rel="noopener noreferrer" onClick={() => setVisited(true)}>
      {paused ? "Renew your membership" : "Get a membership"}
    </a>
  </div>;
}

export function SearchAlertFields({ options, value, onChange, onStatus }: {
  options: SearchAlertOptions; value: SearchAlertChoice; onChange: (value: SearchAlertChoice) => void;
  onStatus?: (status: SearchAlertOptions) => void;
}) {
  const id = useId();
  const [connectingTelegram, setConnectingTelegram] = useState(false);
  useSearchAlertStatus(connectingTelegram && !options.telegram, onStatus);
  const enabled = value.mode !== "off";
  const channels = selectedNotificationChannels(value.transport);
  function toggleChannel(channel: MatchNotificationTransport, checked: boolean) {
    const next = checked ? [...channels, channel] : channels.filter(item => item !== channel);
    onChange(next.length ? { ...value, transport: next.length === 2 ? "both" : next[0] } : { mode: "off", transport: null });
  }
  return <div className="space-y-2">
    <fieldset data-validation-picker className="flex items-center gap-1">
      <legend className="sr-only">Search alerts</legend>
      {(["Off", "On"] as const).map(label => {
        const on = label === "On";
        const selected = on === enabled;
        return <label key={label} className={`btn ${selected ? "btn-primary" : "btn-secondary"} relative min-h-11 cursor-pointer focus-within:outline-2 focus-within:outline-offset-2`}>
          <input type="radio" name={`${id}-enabled`} className="sr-only" checked={selected}
            onChange={() => onChange({ mode: on ? null : "off", transport: null })} />
          {label}
        </label>;
      })}
    </fieldset>
    <p className="text-sm text-ink-muted">Get notified when a new home matches your search.</p>
    {enabled && <>
      <fieldset>
        <legend className="label">How often?</legend>
        {([["daily", "Daily summary (suggested)"], ["instant", "As soon as a matching home appears"]] as const).map(([mode, label]) => (
          <label key={mode} className="flex min-h-9 items-center gap-2 text-sm">
            <input type="radio" name={`${id}-frequency`} checked={value.mode === mode}
              onChange={() => onChange({ ...value, mode })} />
            {label}
          </label>
        ))}
      </fieldset>
      <fieldset>
        <legend className="label">Via</legend>
        {([["email", "Email"], ["telegram", "Telegram"]] as const).map(([transport, label]) => <label key={transport} className="flex min-h-9 items-center gap-2 text-sm">
          <input type="checkbox" name={`${id}-delivery`} checked={channels.includes(transport)} disabled={!options[transport] && !channels.includes(transport)}
            onChange={event => toggleChannel(transport, event.target.checked)} />
          <span>{label}{!options[transport] && (transport === "email" ? " · Verify your account email first" : "")}</span>
        </label>)}
        {!options.telegram && <p className="text-sm text-ink-muted">
          <a className="v6-link inline-flex min-h-11 items-center" href="/sign-in?next=%2Frequests%2Fnew&reconnect=telegram"
            target="_blank" rel="noopener noreferrer" onClick={() => setConnectingTelegram(true)}>
            {options.telegramLinked ? "Allow Telegram messages" : "Connect Telegram"}
          </a>
          <span className="ml-1">Choose Allow messages in Telegram, then return here.</span>
        </p>}
      </fieldset>
      <p className="text-sm text-ink-muted">{SEARCH_ALERT_CONSENT}</p>
    </>}
  </div>;
}

export function searchAlertChoiceComplete(value: SearchAlertChoice, options: SearchAlertOptions) {
  return value.mode === "off" || Boolean(value.mode && value.transport && selectedNotificationChannels(value.transport).every(channel => options[channel]));
}

export function ManageSearchAlerts({ id, options: initialOptions, initial, linkMode }: {
  id: number; options: SearchAlertOptions; initial: SearchAlertChoice; linkMode?: "manage" | "off";
}) {
  const [status, setStatus] = useState<SearchAlertOptions | null>(null);
  const options = status ?? initialOptions;
  const off: SearchAlertChoice = { mode: "off", transport: null };
  const [saved, setSaved] = useState(initial.transport ? initial : off);
  const [value, setValue] = useState(linkMode === "off" ? off : saved);
  const [open, setOpen] = useState(Boolean(linkMode));
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const choice = options.membership ? value : off;
    if (saving || !searchAlertChoiceComplete(choice, options)) return;
    setSaving(true);
    setMessage("");
    try {
      const result = await fetch(`/api/requests/${id}/notifications`, {
        method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(choice),
      });
      if (result.ok) setSaved(choice);
      setMessage(result.ok ? "Search alerts saved." : "Couldn’t save your search alerts.");
    } catch {
      setMessage("Couldn’t save your search alerts.");
    } finally { setSaving(false); }
  }
  return <details id={`search-alert-${id}`} className="max-w-md" open={open} onToggle={event => setOpen(event.currentTarget.open)}>
    <summary className="min-h-11 cursor-pointer py-3">
      <span className="v6-link">Search alerts</span>
      <span className="text-sm text-ink-muted">{" · "}
        {saved.mode === "off" ? options.membership ? "Off" : "Included with membership" : !options.membership ? "Paused" : `${saved.mode === "daily" ? "Daily" : "Instant"} · ${saved.transport === "both" ? "Email & Telegram" : saved.transport === "email" ? "Email" : "Telegram"}`}
      </span>
    </summary>
    {!options.membership ? <form onSubmit={save} className="space-y-3 pb-3">
      <SearchAlertInvitation paused={saved.mode !== "off"} onStatus={setStatus} />
      {saved.mode !== "off" && <button type="submit" className="btn btn-secondary" disabled={saving}>Turn off alerts</button>}
      {message && <p role="status" className="text-sm">{message}</p>}
    </form> : <form onSubmit={save} className="space-y-3 pb-3">
      <SearchAlertFields options={options} value={value} onStatus={setStatus} onChange={choice => { setValue(choice); setMessage(""); }} />
      <button type="submit" className="btn btn-primary" disabled={saving || !searchAlertChoiceComplete(value, options)}>Save alerts</button>
      {message && <p role="status" className="text-sm">{message}</p>}
    </form>}
  </details>;
}
