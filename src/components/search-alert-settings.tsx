"use client";

import { useId, useState, type FormEvent } from "react";
import { selectedNotificationChannels, type MatchNotificationMode, type MatchNotificationTransport, type MatchNotificationSelection } from "@/lib/match-notification-preference";

export type SearchAlertChoice = { mode: MatchNotificationMode | null; transport: MatchNotificationSelection | null };
export type SearchAlertOptions = Record<MatchNotificationTransport, boolean>;

export function SearchAlertFields({ options, value, onChange }: {
  options: SearchAlertOptions; value: SearchAlertChoice; onChange: (value: SearchAlertChoice) => void;
}) {
  const id = useId();
  const enabled = value.mode !== "off";
  const channels = selectedNotificationChannels(value.transport);
  function toggleChannel(channel: MatchNotificationTransport, checked: boolean) {
    const next = checked ? [...channels, channel] : channels.filter(item => item !== channel);
    onChange(next.length ? { ...value, transport: next.length === 2 ? "both" : next[0] } : { mode: "off", transport: null });
  }
  return <div className="space-y-2">
    <fieldset className="flex items-center gap-1">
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
        <legend className="font-retro text-lg">How often?</legend>
        {([["daily", "Daily summary (suggested)"], ["instant", "As soon as a matching home appears"]] as const).map(([mode, label]) => (
          <label key={mode} className="flex min-h-9 items-center gap-2 text-sm">
            <input type="radio" name={`${id}-frequency`} checked={value.mode === mode}
              onChange={() => onChange({ ...value, mode })} />
            {label}
          </label>
        ))}
      </fieldset>
      <fieldset>
        <legend className="font-retro text-lg">Via</legend>
        {([["email", "Email"], ["telegram", "Telegram"]] as const).map(([transport, label]) => <label key={transport} className="flex min-h-9 items-center gap-2 text-sm">
          <input type="checkbox" name={`${id}-delivery`} checked={channels.includes(transport)} disabled={!options[transport] && !channels.includes(transport)}
            onChange={event => toggleChannel(transport, event.target.checked)} />
          <span>{label}{!options[transport] && (transport === "email" ? " · Verify your account email first" : " · Connect and authorise Telegram first")}</span>
        </label>)}
      </fieldset>
    </>}
  </div>;
}

export function searchAlertChoiceComplete(value: SearchAlertChoice, options: SearchAlertOptions) {
  return value.mode === "off" || Boolean(value.mode && value.transport && selectedNotificationChannels(value.transport).every(channel => options[channel]));
}

export function ManageSearchAlerts({ id, options, initial, linkMode }: {
  id: number; options: SearchAlertOptions; initial: SearchAlertChoice; linkMode?: "manage" | "off";
}) {
  const off: SearchAlertChoice = { mode: "off", transport: null };
  const [saved, setSaved] = useState(initial.transport ? initial : off);
  const [value, setValue] = useState(linkMode === "off" ? off : saved);
  const [open, setOpen] = useState(Boolean(linkMode));
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving || !searchAlertChoiceComplete(value, options)) return;
    setSaving(true);
    setMessage("");
    try {
      const result = await fetch(`/api/requests/${id}/notifications`, {
        method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(value),
      });
      if (result.ok) setSaved(value);
      setMessage(result.ok ? "Search alerts saved." : "Couldn’t save your search alerts.");
    } catch {
      setMessage("Couldn’t save your search alerts.");
    } finally { setSaving(false); }
  }
  return <details id={`search-alert-${id}`} className="max-w-md" open={open} onToggle={event => setOpen(event.currentTarget.open)}>
    <summary className="min-h-11 cursor-pointer py-3">
      <span className="v6-link">Search alerts</span>
      <span className="text-sm text-ink-muted">{" · "}
        {saved.mode === "off" ? "Off" : `${saved.mode === "daily" ? "Daily" : "Instant"} · ${saved.transport === "both" ? "Email & Telegram" : saved.transport === "email" ? "Email" : "Telegram"}`}
      </span>
    </summary>
    <form onSubmit={save} className="space-y-3 pb-3">
      <SearchAlertFields options={options} value={value} onChange={choice => { setValue(choice); setMessage(""); }} />
      <button type="submit" className="btn btn-secondary" disabled={saving || !searchAlertChoiceComplete(value, options)}>Save alerts</button>
      {message && <p role="status" className="text-sm">{message}</p>}
    </form>
  </details>;
}
