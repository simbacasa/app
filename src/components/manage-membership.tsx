"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { membershipCopy } from "@/lib/membership-copy";
import { contribution, type MembershipLocale } from "@/lib/membership-contract";
import { MembershipPicker } from "./membership-picker";
import { RetroError } from "./v6/retro-error";

export function ManageMembership({ locale, cents, paidCents, renewal, termination, cancelled, canAdjust, onHold }: {
  locale: MembershipLocale; cents: number; paidCents: number; renewal: string; termination: string;
  cancelled: boolean; canAdjust: boolean; onHold: boolean;
}) {
  const copy = membershipCopy[locale];
  const de = locale === "de";
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  async function act(kind: string, amount?: number) {
    if (busy) return;
    setBusy(true);
    setError("");
    setStatus("");
    try {
      const response = await fetch("/api/membership/manage", {
        method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ kind, amount }),
      });
      const result = await response.json() as { url?: string };
      if (!response.ok) return setError(copy.unavailable);
      if (result.url) return window.location.assign(result.url);
      setConfirm(false);
      if (amount !== undefined) {
        const value = contribution(Math.round(amount * 100), locale);
        setStatus(de ? `Dein neuer Jahresbeitrag von ${value} gilt ab dem ${renewal}.`
          : `Your new annual contribution of ${value} applies from ${renewal}.`);
      }
      router.refresh();
    } catch {
      setError(copy.unavailable);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      {canAdjust && (
        <details className="border-y border-line py-3">
          <summary className="cursor-pointer font-medium text-petrol">{de ? "Jahresbeitrag ändern" : "Change annual contribution"}</summary>
          <div className="mt-4">
            <MembershipPicker locale={locale} initial={cents / 100} action={copy.update} onContinue={busy ? undefined : (amount) => act("amount", amount)}
              beforeAction={(amount) => <p className="mt-4 text-sm">
                {de ? "Aktueller Beitrag" : "Current contribution"} {contribution(paidCents, locale)} · {de ? "Neuer Beitrag" : "New contribution"} {contribution(Math.round(amount * 100), locale)}
                <br />{de ? "Gültig ab" : "Applies from"} {renewal}. {copy.today}
              </p>} />
          </div>
        </details>
      )}
      <div className="flex flex-wrap gap-3">
        <button className="btn btn-secondary" disabled={busy} onClick={() => act("portal")}>{copy.portal}</button>
        {!onHold && (cancelled
          ? <button className="btn btn-secondary" disabled={busy} onClick={() => act("reactivate")}>{copy.reactivate}</button>
          : <button className="v6-link min-h-11" disabled={busy} onClick={() => setConfirm(!confirm)}>{copy.cancel}</button>)}
      </div>
      {confirm && !cancelled && (
        <div className="border-l-4 border-gold pl-4">
          <p>{de ? "Deine Mitgliedschaft endet am" : "Your membership ends on"} {termination}. {de ? "Es folgt keine weitere Abbuchung." : "No further payment will be collected."}</p>
          <button className="btn btn-secondary mt-3" disabled={busy} onClick={() => act("cancel")}>{copy.confirmCancel}</button>
        </div>
      )}
      {status && <p role="status">{status}</p>}
      {error && <RetroError>{error}</RetroError>}
    </div>
  );
}
