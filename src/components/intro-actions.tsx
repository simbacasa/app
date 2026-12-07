"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { IntroShareFields } from "./intro-share-fields";

/** Prototype (P0-H): answer an introduction request on the website. */
export function IntroActions({ id, hasUsername }: { id: number; hasUsername: boolean }) {
  const router = useRouter();
  const [accepting, setAccepting] = useState(false);
  const [kind, setKind] = useState<"username" | "link">(hasUsername ? "username" : "link");
  const [url, setUrl] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function act(action: string, share?: unknown) {
    const response = await fetch(`/api/introductions/${id}`, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action, share }),
    });
    if (!response.ok) { setError((await response.json().catch(() => ({}))).error ?? "Couldn't save that."); return; }
    router.refresh();
  }

  return (
    <div className="mt-3">
      {accepting ? (
        <>
          <IntroShareFields hasUsername={hasUsername} kind={kind} setKind={setKind} url={url} setUrl={setUrl} />
          <button type="button" className="btn btn-primary mt-3" onClick={() => act("accept", { kind, url })}>Accept and share</button>
        </>
      ) : (
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn btn-primary" onClick={() => setAccepting(true)}>Accept</button>
          <button type="button" className="btn btn-secondary" onClick={() => act("decline")}>Decline</button>
          <button type="button" className="v6-link min-h-11 px-2" onClick={() => act("block")}>Block this person</button>
        </div>
      )}
      {error && <p role="alert" className="mt-2 text-sm text-delete">{error}</p>}
    </div>
  );
}

/** Stop (or allow again) all introduction requests. */
export function IntroPauseToggle({ paused }: { paused: boolean }) {
  const router = useRouter();
  return (
    <button type="button" className="v6-link min-h-11" onClick={async () => {
      await fetch("/api/introductions", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ paused: !paused }) });
      router.refresh();
    }}>
      {paused ? "Allow introduction requests again" : "Stop all introduction requests"}
    </button>
  );
}
