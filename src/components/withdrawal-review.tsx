"use client";
import { Notification } from "@/components/v6/notification";
import { useState } from "react";
import { useRouter } from "next/navigation";

export function WithdrawalReview({ id }: { id: string }) {
  const router = useRouter();
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function approve() {
    setBusy(true);
    setError("");
    try {
      const result = await fetch("/api/membership/withdrawal-review", {
        method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ id }),
      });
      if (!result.ok) {
        const data = await result.json().catch(() => null);
        throw new Error(data?.error ?? "The withdrawal couldn't be processed.");
      }
      router.refresh();
    } catch (error) {
      setError(error instanceof Error ? error.message : "The withdrawal couldn't be processed.");
    } finally { setBusy(false); }
  }
  return <div className="mt-3 space-y-2">
    {confirm && <p className="text-sm">Confirm only after checking that the member has a valid right of withdrawal. This refunds the test payment and ends its publishing access.</p>}
    <button className="btn btn-secondary" disabled={busy} onClick={() => confirm ? approve() : setConfirm(true)}>
      {confirm ? "Approve test withdrawal" : "Review withdrawal"}
    </button>
    {error && <Notification tone="error">{error}</Notification>}
  </div>;
}
