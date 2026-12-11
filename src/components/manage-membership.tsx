"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { membershipCopy } from "@/lib/membership-copy";
import { contribution, type MembershipLocale } from "@/lib/membership-contract";
import { MembershipPicker } from "./membership-picker";
import { BackChevron } from "./v6/back-link";
import { WindowTitleBar } from "./v6/window-title-bar";
import { RetroError } from "./v6/retro-error";

export function ManageMembership({ locale, cents, paidCents, renewal, termination, cancelled, canAdjust, onHold, billsAgain, refund, preview, hasPaymentHistory }: {
  locale: MembershipLocale; cents: number; paidCents: number; renewal: string; termination: string;
  cancelled: boolean; canAdjust: boolean; onHold: boolean; billsAgain: boolean; refund: number; preview: boolean; hasPaymentHistory: boolean;
}) {
  const copy = membershipCopy[locale];
  const de = locale === "de";
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [portalNotice, setPortalNotice] = useState("");
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewCard, setPreviewCard] = useState("Visa ···· 4242");

  const previewCardOptions = ["Visa ···· 4242", "Mastercard ···· 4444"];

  function downloadSampleReceipt() {
    const amount = contribution(paidCents, locale);
    const receipt = `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<title>SimbaCasa sample receipt</title>
<style>
  body { max-width: 36rem; margin: 3rem auto; padding: 0 1rem; color: #102928; font: 1rem/1.6 system-ui, sans-serif; }
  h1 { font-family: Georgia, serif; color: #004e4e; }
  dl { border-block: 1px solid #004e4e; padding: 1rem 0; }
  dd { margin: 0; font-weight: 600; }
</style>
<h1>SimbaCasa sample receipt</h1>
<p>Demo only. No payment was made.</p>
<dl>
  <dt>Membership</dt><dd>SimbaCasa Monthly Membership</dd>
  <dt>Sample payment</dt><dd>${amount}</dd>
</dl>
</html>`;
    const url = URL.createObjectURL(new Blob([receipt], { type: "text/html;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "simbacasa-sample-receipt.html";
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function openPaymentPortal() {
    if (busy) return;
    setError("");
    setPortalNotice("");
    if (preview) {
      setPreviewOpen((open) => !open);
      return;
    }

    setBusy(true);
    try {
      const response = await fetch("/api/membership/manage", {
        method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ kind: "portal" }),
      });
      const result = await response.json() as { url?: string; code?: string };
      if (response.ok && result.url) {
        window.location.assign(result.url);
        return;
      }
    } catch {
      // Keep payment history accessible if the portal cannot be reached.
    } finally {
      setBusy(false);
    }
    setPortalNotice("We couldn’t open Stripe to show your payment method and receipts. Please try again in a moment.");
  }

  async function act(kind: string, amount?: number) {
    if (busy) return;
    setBusy(true);
    setError("");
    setStatus("");
    try {
      const response = await fetch("/api/membership/manage", {
        method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ kind, amount }),
      });
      const result = await response.json() as { url?: string; code?: string };
      if (!response.ok) return setError(result.code === "amountError" ? copy.amountError
        : result.code === "billingDetailsRequired" ? (de
          ? "Ergänze unter Zahlungsmethode und Belege deinen Namen und deine Rechnungsadresse. Versuch es dann erneut."
          : "Add your name and billing address under Manage payment method and receipts, then try changing your contribution again.")
          : copy.unavailable);
      if (result.url) return window.location.assign(result.url);
      setConfirm(false);
      if (amount !== undefined) {
        const value = contribution(Math.round(amount * 100), locale);
        setStatus(de ? `Dein neuer Monatsbeitrag von ${value} gilt ab dem ${renewal}.`
          : `Your new monthly contribution of ${value} applies from ${renewal}.`);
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
        <details className="group">
          <summary className="btn btn-secondary flex w-full cursor-pointer list-none justify-between gap-3 [&::-webkit-details-marker]:hidden">
            {de ? "Monatsbeitrag ändern" : "Change monthly contribution"}
            <span className="shrink-0 -rotate-90 group-open:rotate-90"><BackChevron /></span>
          </summary>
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
        <button className="btn btn-secondary" disabled={busy} aria-expanded={preview ? previewOpen : undefined} onClick={openPaymentPortal}>{copy.portal}</button>
        {!onHold && (cancelled
          ? <button className="btn btn-secondary" disabled={busy} onClick={() => act("reactivate")}>{copy.reactivate}</button>
          : <button className="v6-link min-h-11" disabled={busy} onClick={() => setConfirm(!confirm)}>{copy.cancel}</button>)}
      </div>
      {previewOpen && (
        <section className="border border-petrol" aria-labelledby="sample-payment-title">
          <WindowTitleBar label={<h2 id="sample-payment-title">Payment management demo</h2>} />
          <div className="space-y-4 px-4 py-4">
            <p className="text-sm text-ink-muted">Sample data only. Changes reset when you reload this page.</p>
            <div>
              <p className="text-sm text-ink-muted">Payment method</p>
              <p role="status" className="mt-1 font-medium">{previewCard}</p>
              <details className="mt-2">
                <summary className="v6-link cursor-pointer">Try a different demo card</summary>
                <div className="mt-2 flex flex-wrap gap-2">
                  {previewCardOptions.map((card) => (
                    <button key={card} type="button" className="btn btn-secondary" aria-pressed={previewCard === card}
                      onClick={() => setPreviewCard(card)}>{card}</button>
                  ))}
                </div>
              </details>
            </div>
            <details className="border-t border-line pt-3">
              <summary className="v6-link cursor-pointer">View sample receipt</summary>
              <div className="mt-3 space-y-1 bg-gold-tint p-3">
                <p className="font-medium">SimbaCasa Monthly Membership</p>
                <p>Sample payment · {contribution(paidCents, locale)}</p>
                <button type="button" className="v6-link inline-flex min-h-11 items-center" onClick={downloadSampleReceipt}>
                  Download sample receipt
                </button>
              </div>
            </details>
          </div>
        </section>
      )}
      {portalNotice && (
        <div role="status" className="space-y-2 border-l-4 border-gold bg-gold-tint px-4 py-3 text-sm text-ink">
          <p>{portalNotice}</p>
          {hasPaymentHistory && <a className="v6-link inline-flex min-h-11 items-center" href="#payment-history">View payment history</a>}
        </div>
      )}
      {confirm && !cancelled && (
        <div className="border-l-4 border-gold pl-4">
          <p>{de ? "Deine Mitgliedschaft endet am" : "Your membership ends on"} {termination}. {billsAgain
              ? (de ? "Eine weitere Jahreszahlung ist geplant. Ungenutzte Tage werden anteilig erstattet." : "One annual payment is still scheduled. Unused days will be refunded.")
              : (de ? "Es folgt keine weitere Abbuchung." : "No further payment will be collected.")}
            {refund > 0 && <> {de ? "Voraussichtliche Erstattung" : "Expected refund"} · {contribution(refund, locale)}.</>}</p>
          <button className="btn btn-secondary mt-3" disabled={busy} onClick={() => act("cancel")}>{copy.confirmCancel}</button>
        </div>
      )}
      {status && <p role="status">{status}</p>}
      {error && <RetroError>{error}</RetroError>}
    </div>
  );
}
