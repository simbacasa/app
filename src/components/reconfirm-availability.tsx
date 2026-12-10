"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

export function ReconfirmAvailability({ kind, id }: { kind: "offer" | "search"; id: number }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  async function confirm() {
    setBusy(true);
    try {
      const response = await fetch("/api/availability/confirm", {
        method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ id, kind }),
      });
      if (!response.ok) {
        const data = await response.json().catch(() => null);
        throw new Error(data?.error ?? "Couldn’t confirm right now.");
      }
      setStatus("Availability confirmed.");
      router.refresh();
    } catch (error) { setStatus(error instanceof Error ? error.message : "Couldn’t confirm right now."); }
    finally { setBusy(false); }
  }
  return <div>
    <button className="btn btn-secondary" type="button" disabled={busy} onClick={confirm}>
      {kind === "offer" ? "Still available" : "Still looking"}
    </button>
    {status && <p role="status" className="text-sm">{status}</p>}
  </div>;
}
