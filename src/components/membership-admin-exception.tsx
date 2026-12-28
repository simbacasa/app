"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

export function MembershipAdminException({ userId, grants }: { userId: string; grants: number[] }) {
  const router = useRouter();
  const [action, setAction] = useState("grant");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const values = new FormData(event.currentTarget);
    setBusy(true);
    setStatus("");
    try {
      const end = values.get("end");
      const response = await fetch("/api/admin/membership", {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({
          userId, reason: values.get("reason"), kind: action, paymentId: Number(values.get("paymentId")),
          endsAt: typeof end === "string" && end ? new Date(end).toISOString() : null,
        }),
      });
      const result = await response.json();
      setStatus(response.ok ? "Exception recorded." : result.error ?? "Couldn’t save the exception.");
      if (response.ok) router.refresh();
    } catch { setStatus("Couldn’t save the exception."); }
    finally { setBusy(false); }
  }
  return <form className="mt-5 space-y-3 border-t border-line-strong pt-5" onSubmit={submit}>
    <h3 className="v6-h3 text-petrol">Publishing exception</h3>
    <p className="text-sm text-ink-muted">Recorded with your reason. This adjusts publishing access only and does not change Stripe billing.</p>
    <label className="block"><span className="label">Action</span>
      <select className="field" value={action} onChange={(event) => setAction(event.target.value)}>
        <option value="grant">Grant publishing access</option>
        {grants.length > 0 && <option value="revoke">End a manual grant</option>}
      </select>
    </label>
    {action === "grant"
      ? <label className="block"><span className="label">Access ends (local time)</span><input type="datetime-local" className="field" name="end" required /></label>
      : <label className="block"><span className="label">Grant</span><select name="paymentId" className="field">
        {grants.map((id) => <option key={id} value={id}>Grant {id}</option>)}
      </select></label>}
    <label className="block"><span className="label">Reason</span><textarea name="reason" className="field" maxLength={1000} required /></label>
    <button className="btn btn-primary" type="submit" disabled={busy}>Record exception</button>
    {status && <p role="status">{status}</p>}
  </form>;
}
