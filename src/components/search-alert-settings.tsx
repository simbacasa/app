"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { PixelIcon } from "@/components/brand/v2/analog";
import { RetroDialog } from "@/components/v6/retro-dialog";
import { reportPublishingIssue } from "@/lib/publishing-steps";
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
    <a className="v6-link action-text inline-flex min-h-11 items-center" href="/membership" target="_blank" rel="noopener noreferrer" onClick={() => setVisited(true)}>
      {paused ? "Renew your membership" : "Get a membership"}
    </a>
  </div>;
}

export function SearchAlertFields({ id, options, value, onChange, onStatus, withSwitch = true }: {
  id: string; options: SearchAlertOptions; value: SearchAlertChoice; onChange: (value: SearchAlertChoice) => void;
  onStatus?: (status: SearchAlertOptions) => void;
  /** Off and On. The window on My Posts has its own button for turning alerts off. */
  withSwitch?: boolean;
}) {
  const [connectingTelegram, setConnectingTelegram] = useState(false);
  useSearchAlertStatus(connectingTelegram && !options.telegram, onStatus);
  const enabled = value.mode !== "off";
  const channels = selectedNotificationChannels(value.transport);
  function toggleChannel(channel: MatchNotificationTransport, checked: boolean) {
    const next = checked ? [...channels, channel] : channels.filter(item => item !== channel);
    onChange({ ...value, transport: next.length === 2 ? "both" : next[0] ?? null });
  }
  return <div className="space-y-2">
    {withSwitch && <fieldset className="flex items-center gap-1">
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
    </fieldset>}
    <p className="text-sm text-ink-muted">Get notified when a new home matches your search.</p>
    {enabled && <>
      <fieldset id={`${id}-frequency`} data-validation-picker>
        <legend className="label">How often?</legend>
        {([["daily", "Daily summary (suggested)"], ["instant", "As soon as a matching home appears"]] as const).map(([mode, label]) => (
          <label key={mode} className="flex min-h-9 items-center gap-2 text-sm">
            <input type="radio" name={`${id}-frequency`} checked={value.mode === mode}
              onChange={() => onChange({ ...value, mode })} />
            {label}
          </label>
        ))}
      </fieldset>
      <fieldset id={`${id}-channels`} data-validation-picker>
        <legend className="label">Via</legend>
        {([["email", "Email"], ["telegram", "Telegram"]] as const).map(([transport, label]) => <label key={transport} className="flex min-h-9 items-center gap-2 text-sm">
          <input type="checkbox" name={`${id}-delivery`} checked={channels.includes(transport)} disabled={!options[transport] && !channels.includes(transport)}
            onChange={event => toggleChannel(transport, event.target.checked)} />
          <span>{label}{!options[transport] && (transport === "email" ? " · Verify your account email first" : "")}</span>
        </label>)}
        {!options.telegram && <p className="text-sm text-ink-muted">
          <a className="v6-link action-text inline-flex min-h-11 items-center" href="/sign-in?next=%2Frequests%2Fnew&reconnect=telegram"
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

/** What is still missing before the alerts can be saved, and the part of the settings to show it at. */
export function searchAlertIssue(value: SearchAlertChoice, options: SearchAlertOptions): { part: "frequency" | "channels"; message: string } | null {
  if (value.mode === "off") return null;
  const channels = selectedNotificationChannels(value.transport);
  if (!value.mode) return { part: "frequency", message: channels.length
    ? "Choose how often you’d like your search alerts."
    : "Choose how often you’d like your search alerts and where to get them." };
  const part = "channels";
  if (channels.includes("telegram") && !options.telegram) return { part, message: "We can’t message you on Telegram yet. Connect it or untick it." };
  if (channels.includes("email") && !options.email) return { part, message: "Verify your account email first or untick it." };
  if (channels.length) return null;
  return { part, message: options.email && options.telegram ? "Choose where to get your search alerts: email or Telegram."
    : options.email ? "Tick Email or connect Telegram to get your search alerts."
    : options.telegram ? "Tick Telegram to get your search alerts."
    : "Connect Telegram or verify your account email to get search alerts." };
}

const channelNames = { email: "Email", telegram: "Telegram", both: "Email and Telegram" } as const;

/** The alerts of one search on My Posts: a link that says how they stand and a window to change them. */
export function ManageSearchAlerts({ id, search, resting = false, options: initialOptions, initial, startOpen = false }: {
  id: number;
  /** City and dates, because someone can have several searches. */
  search: string;
  /** The search is paused or over, so nothing is sent for now. */
  resting?: boolean;
  options: SearchAlertOptions; initial: SearchAlertChoice;
  /** Someone came from the link in an alert. */
  startOpen?: boolean;
}) {
  const fieldsId = `search-alert-${id}`;
  const router = useRouter();
  const [status, setStatus] = useState<SearchAlertOptions | null>(null);
  const options = status ?? initialOptions;
  const off: SearchAlertChoice = { mode: "off", transport: null };
  const saved = initial.transport ? initial : off;
  const on = saved.mode !== "off";
  const unchosen: SearchAlertChoice = { mode: null, transport: null };
  const [value, setValue] = useState(on ? saved : unchosen);
  const [open, setOpen] = useState(startOpen);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  function start() {
    setValue(on ? saved : unchosen);
    setError("");
    setOpen(true);
  }

  async function save(choice: SearchAlertChoice) {
    if (saving) return;
    setSaving(true);
    setError("");
    try {
      const result = await fetch(`/api/requests/${id}/notifications`, {
        method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(choice),
      });
      if (!result.ok) throw new Error();
      setOpen(false);
      router.refresh();
    } catch {
      setError("Couldn’t save your search alerts. Please try again.");
    } finally { setSaving(false); }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const issue = searchAlertIssue(value, options);
    if (issue) reportPublishingIssue(event.currentTarget, `${fieldsId}-${issue.part}`, issue.message);
    else void save(value);
  }

  const state = !on ? "Off" : !options.membership || resting ? "Paused"
    : `${saved.mode === "daily" ? "Daily" : "Instant"}, ${channelNames[saved.transport!]}`;
  const turnOff = on && <button type="button" className="btn btn-secondary" disabled={saving} onClick={() => void save(off)}>Turn off alerts</button>;

  return <div id={fieldsId} className="scroll-mt-6">
    <button type="button" className="v6-link inline-flex min-h-11 items-center gap-1.5 text-left !font-retro text-lg" aria-haspopup="dialog" onClick={start}>
      <PixelIcon name="bell" size={16} className="shrink-0" />
      <span><span className="sr-only">Search </span>Alerts: <span role="status">{state}</span></span>
    </button>
    {open && <RetroDialog title="Search alerts" busy={saving} onClose={() => setOpen(false)}
      footer={options.membership ? <div className="flex flex-wrap justify-end gap-2">
        {turnOff}
        <button type="submit" form={`${fieldsId}-form`} className="btn btn-primary" disabled={saving}>Save alerts</button>
      </div> : turnOff ? <div className="flex justify-end">{turnOff}</div> : undefined}>
      <form id={`${fieldsId}-form`} noValidate onSubmit={submit} className="space-y-3">
        <p className="v6-h3 text-petrol">{search}</p>
        {options.membership && resting && <p className="text-sm">Your search isn’t online right now, so no alerts are sent. They start once it’s back up.</p>}
        {options.membership
          ? <SearchAlertFields id={fieldsId} withSwitch={false} options={options} value={value} onStatus={setStatus} onChange={choice => { setValue(choice); setError(""); }} />
          : <SearchAlertInvitation paused={on} onStatus={setStatus} />}
        {error && <p role="alert" className="text-sm">{error}</p>}
      </form>
    </RetroDialog>}
  </div>;
}
