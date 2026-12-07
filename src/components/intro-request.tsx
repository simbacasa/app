"use client";

import { useState } from "react";
import { IntroShareFields } from "./intro-share-fields";

/** Prototype (P0-H): ask the host for an introduction through the SimbaCasa bot. */
export function IntroRequest({ listingId, hasUsername }: { listingId: number; hasUsername: boolean }) {
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<"username" | "link">(hasUsername ? "username" : "link");
  const [url, setUrl] = useState("");
  const [state, setState] = useState<{ ok?: boolean; message?: string }>({});

  async function send() {
    const response = await fetch("/api/introductions", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ listingId, share: { kind, url } }),
    });
    const body = await response.json().catch(() => ({}));
    setState(response.ok
      ? { ok: true, message: "Sent. The host gets your request from the SimbaCasa bot and can accept or decline." }
      : { ok: false, message: body.error ?? "Couldn't send that." });
  }

  if (state.ok) return <p role="status" className="border-l-2 border-petrol pl-3 text-sm">{state.message}</p>;
  return (
    <div className="border-t border-line pt-4">
      <p className="v6-edition">Prototype</p>
      {!open ? (
        <button type="button" onClick={() => setOpen(true)} className="btn btn-secondary mt-2 w-full">
          Ask for an introduction
        </button>
      ) : (
        <div className="mt-2">
          <p className="text-sm text-ink-muted">The bot asks the host. Nothing about you is shared unless they accept.</p>
          <IntroShareFields hasUsername={hasUsername} kind={kind} setKind={setKind} url={url} setUrl={setUrl} />
          {state.message && <p role="alert" className="mt-2 text-sm text-delete">{state.message}</p>}
          <button type="button" onClick={send} className="btn btn-primary mt-3 w-full">Send request</button>
        </div>
      )}
    </div>
  );
}
