"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { RetroDialog } from "./v6/retro-dialog";
import type { DraftRevision } from "@/lib/account-draft-types";

export function DeleteAccountDraft({ id, version }: DraftRevision) {
  const router = useRouter();
  const [confirm, setConfirm] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [refreshing, startRefresh] = useTransition();
  const busy = deleting || refreshing;
  const [error, setError] = useState("");

  async function remove() {
    setDeleting(true);
    setError("");
    try {
      const result = await fetch(`/api/publishing/drafts/${id}?version=${version}`, { method: "DELETE" });
      if (!result.ok) throw new Error((await result.json()).error);
      // The window closes together with the draft leaving the list.
      startRefresh(() => {
        router.refresh();
        setConfirm(false);
      });
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Couldn’t delete this draft. Try again.");
    } finally {
      setDeleting(false);
    }
  }

  return <>
    <button type="button" className="v6-link action-text min-h-11 text-sm" onClick={() => { setError(""); setConfirm(true); }}>Delete draft</button>
    {confirm && <RetroDialog title="Delete this draft?" compactFooter busy={busy} onClose={() => setConfirm(false)}
      footer={<div className="flex flex-wrap justify-end gap-2">
        <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => setConfirm(false)}>Keep draft</button>
        <button type="button" className="btn btn-primary" disabled={busy} onClick={() => void remove()}>Delete draft</button>
      </div>}>
      <p>This permanently deletes the draft from My Posts.</p>
      {error && <p role="alert" className="mt-2">{error}</p>}
    </RetroDialog>}
  </>;
}
