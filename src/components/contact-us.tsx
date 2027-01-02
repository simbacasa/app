"use client";

import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { PixelScene } from "@/components/pixel-scene";
import { RetroDropdown } from "@/components/retro-dropdown";
import { RetroDialog } from "@/components/v6/retro-dialog";
import { RetroError } from "@/components/v6/retro-error";
import { botCheckToken } from "@/lib/bot-check-browser";
import { CONTACT_SCENE_HEIGHT, CONTACT_SCENE_MIN_WIDTH, CONTACT_SCENE_SENT, CONTACT_SCENE_WAITING, drawContactScene } from "@/lib/contact-scene";
import { supportTopicKeys, supportTopics, type SupportContext, type SupportTopic } from "@/lib/support-topics";

export function ContactUs({ email, topic = "general", context, label = "Contact us", defaultOpen = false, className = "v6-link action-text inline-flex min-h-11 items-center" }: {
  email?: string | null;
  topic?: SupportTopic;
  context?: SupportContext;
  label?: string;
  defaultOpen?: boolean;
  className?: string;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const trigger = useRef<HTMLButtonElement>(null);
  return <>
    <button ref={trigger} className={className} type="button" aria-haspopup="dialog" onClick={() => setOpen(true)}>{label}</button>
    {open && <ContactWindow email={email} topic={topic} context={context} onClose={() => {
      setOpen(false);
      requestAnimationFrame(() => trigger.current?.focus({ preventScroll: true }));
    }} />}
  </>;
}

function ContactWindow({ email, topic: firstTopic, context, onClose }: {
  email?: string | null; topic: SupportTopic; context?: SupportContext; onClose: () => void;
}) {
  const formId = useId();
  const topicId = useId();
  const [topic, setTopic] = useState(firstTopic);
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      const field = document.getElementById(topicId);
      if (field && !field.closest("dialog")?.contains(document.activeElement)) field.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [topicId]);
  const [id] = useState(() => crypto.randomUUID());
  const [replyEmail, setReplyEmail] = useState(email ?? "");
  useEffect(() => {
    if (email !== undefined) return;
    const controller = new AbortController();
    fetch("/api/support", { signal: controller.signal }).then(response => response.ok ? response.json() : null)
      .then(data => { if (typeof data?.email === "string") setReplyEmail(current => current || data.email); })
      .catch(() => undefined);
    return () => controller.abort();
  }, [email]);
  const checkBox = useRef<HTMLDivElement>(null);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string>();
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    setBusy(true);
    setError(undefined);
    try {
      const botCheck = await botCheckToken(checkBox.current);
      const response = await fetch("/api/support", { method: "POST",
        headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...fields, id, context, botCheck }) });
      if (response.ok) setSent(true);
      else {
        const body = await response.json().catch(() => null);
        setError(body?.error || "We couldn’t send your message. Please try again.");
      }
    } catch {
      setError("We couldn’t send your message. Please try again.");
    } finally { setBusy(false); }
  }

  const send = !sent && (
    <div className="flex justify-end">
      <button type="submit" form={formId} className="btn btn-primary" disabled={busy}>Send<span className="max-sm:sr-only"> message</span></button>
    </div>
  );

  return <RetroDialog title="Contact Us" onClose={onClose} busy={busy}
    framed writing topAction compactFrame centerCompact compactTitleBar compactFooter seafoam lockScroll
    bodyClassName="px-4 py-3 text-left font-sans sm:px-5"
    titleIcon={<svg aria-hidden="true" focusable="false" className="shrink-0" width="22" height="22"
      viewBox="0 0 22 22" shapeRendering="crispEdges">
      <path fill="currentColor" d="M2 5h18v1h1v11h-1v1H2v-1H1V6h1z" />
      <path fill="var(--special-ivory)" d="M3 7h16v9H3z" />
      <path fill="var(--color-gold)" d="M3 7h16v1h-2v1h-2v1h-2v1H9v-1H7V9H5V8H3zm0 8h16v1H3z" />
      <path fill="currentColor" d="M3 7h2v1h2v1h2v1h4V9h2V8h2V7h2v1h-2v1h-2v1h-2v1H9v-1H7V9H5V8H3z" />
    </svg>} footer={send}>
    {/* On very low screens the form matters more than the picture. */}
    <PixelScene draw={drawContactScene} until={sent ? CONTACT_SCENE_SENT : CONTACT_SCENE_WAITING}
      height={CONTACT_SCENE_HEIGHT} minWidth={CONTACT_SCENE_MIN_WIDTH}
      className="-mt-1 mb-1.5 [@media(max-height:600px)]:hidden" />
    {sent ? <p role="status">Thanks for reaching out! We'll get back to you by email.</p> :
      <form id={formId} className="space-y-3" onSubmit={submit}>
        <h3 className="v6-h3 text-petrol">How can we help?</h3>
        <p className="text-sm text-ink-muted"><strong>Can’t sign in?</strong> Tell us what happened and we’ll help you sort it out. You can also cancel your membership or withdraw from your contract by writing to <a className="v6-link" href="mailto:hello@simbacasa.com">hello@simbacasa.com</a>.</p>
        <fieldset className="space-y-3" disabled={busy}>
          <div><label className="label" htmlFor={topicId}>Topic</label>
            <RetroDropdown id={topicId} className="flex w-full" label="Topic" value={topic} onChange={value => setTopic(value as SupportTopic)}
              options={supportTopicKeys.map(key => ({ value: key, label: supportTopics[key] }))} />
            <input type="hidden" name="topic" value={topic} />
          </div>
          <label className="block"><span className="label">Your message</span>
            <textarea className="field resize-y" name="message" rows={3} maxLength={3000} required />
          </label>
          <label className="block"><span className="label">Your email address</span>
            <input className="field" name="email" type="email" value={replyEmail} onChange={(event) => setReplyEmail(event.target.value)} autoComplete="email" maxLength={254} required />
          </label>
          <label hidden>Website<input name="website" tabIndex={-1} autoComplete="off" /></label>
        </fieldset>
        <div ref={checkBox} />
        {error && <RetroError>{error}</RetroError>}
      </form>}
  </RetroDialog>;
}
