"use client";

import { RetroError } from "@/components/v6/retro-error";
import { useRouter } from "next/navigation";
import { useState } from "react";

/**
 * Confirm deletion in place for a home offer or search.
 * It asks once more in place, since there's no undo.
 */
export function DeleteButton({ endpoint, what, returnHref = "/my-listings", secondary = false }: { endpoint: string; what: string; returnHref?: string; secondary?: boolean }) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function remove() {
    setBusy(true);
    setError(null);
    const response = await fetch(endpoint, { method: "DELETE" });
    if (!response.ok) {
      const body = (await response.json().catch(() => ({}))) as { error?: string };
      setError(body.error ?? "Couldn't delete that.");
      setBusy(false);
      return;
    }
    router.push(returnHref);
    router.refresh();
  }

  if (!confirming) {
    return (
      <button type="button" onClick={() => setConfirming(true)} className={secondary ? "v6-link min-h-11 text-sm" : "btn btn-delete w-full"}>
        Delete {what}
      </button>
    );
  }

  return (
    <div className="card border-delete p-4">
      <p className="text-sm text-center">
        Delete this {what} for good? This can&apos;t be undone.
      </p>
      {error && <RetroError className="mt-2">{error}</RetroError>}
      <div className="btn-row mt-3">
        <button type="button" onClick={() => setConfirming(false)} disabled={busy} className="btn btn-secondary">
          Keep it
        </button>
        <button type="button" onClick={remove} disabled={busy} className="btn btn-delete">
          {busy ? "Deleting…" : "Yes, delete"}
        </button>
      </div>
    </div>
  );
}
