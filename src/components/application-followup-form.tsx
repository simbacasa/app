"use client";

import { useState } from "react";

export function ApplicationFollowupForm({ question, requestedAt, de, retry, returnTo }: {
  question: string | null;
  requestedAt: Date;
  de: boolean;
  retry: boolean;
  returnTo: "verify" | "join";
}) {
  const [edited, setEdited] = useState(false);
  return <section className="onboarding-panel" data-unsaved={edited || undefined}>
    <form action="/api/join/followup" method="post" className="space-y-4">
      <h1 className="v6-h1">{de ? "Eine kurze Rückfrage" : "A quick follow-up"}</h1>
      <p className="whitespace-pre-wrap">{question}</p>
      <p className="text-sm text-ink-muted">{de ? "Bitte sende hier keine Ausweisdaten oder Fotos." : "Please leave out identity document details and photos."}</p>
      <label className="block">
        <span className="label">{de ? "Deine Antwort" : "Your reply"}</span>
        <textarea name="answer" className="field" rows={4} maxLength={2000} required
          onChange={event => setEdited(event.target.value.trim() !== "")} />
      </label>
      <input type="hidden" name="requestedAt" value={requestedAt.toISOString()} />
      <input type="hidden" name="returnTo" value={returnTo} />
      <input type="hidden" name="lang" value={de ? "de" : "en"} />
      {retry && <p role="alert">{de ? "Deine Antwort konnte nicht gespeichert werden. Versuche es erneut." : "We couldn’t save your reply. Please try again."}</p>}
      <button className="btn btn-primary">{de ? "Antwort senden" : "Send reply"}</button>
    </form>
  </section>;
}
