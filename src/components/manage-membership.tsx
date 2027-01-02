"use client";

import { trackLaunchEvent } from "@/lib/launch-analytics";

import { Notification } from "@/components/v6/notification";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { membershipCopy } from "@/lib/membership-copy";
import { ANNUAL_CHANGE_CONSENT_VERSION, annualChangeConsent, billingDate, contribution, type MembershipLocale } from "@/lib/membership-contract";
import { MembershipPicker } from "./membership-picker";
import { membershipLinkClass } from "@/lib/membership-link-class";
import { MembershipView, useMembershipViews } from "./membership-management";
import { WindowTitleBar } from "./v6/window-title-bar";
import { RetroError } from "./v6/retro-error";

export function ManageMembership({ interval = "month", locale, cents, paidCents, renewalAt, canReactivate, canAdjust, preview, hasPaymentHistory }: {
  locale: MembershipLocale; cents: number; paidCents: number; renewalAt: string | null;
  interval?: "month" | "year";
  canReactivate: boolean; canAdjust: boolean; preview: boolean; hasPaymentHistory: boolean;
}) {
  const copy = membershipCopy[locale];
  const de = locale === "de";
  const router = useRouter();
  const views = useMembershipViews();
  const renewal = renewalAt ? billingDate(new Date(renewalAt), locale) : "";
  const [consentDate, setConsentDate] = useState<string | null>(null);
  const confirmed = Boolean(renewalAt && consentDate === renewalAt);
  const [busy, setBusy] = useState(false);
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
  <dt>Membership</dt><dd>SimbaCasa ${interval === "year" ? "Annual" : "Monthly"} Membership</dd>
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
    setPortalNotice(de
      ? "Stripe konnte nicht geöffnet werden. Bitte versuche es gleich noch einmal, um deine Zahlungsmethode und Belege zu sehen."
      : "We couldn’t open Stripe to show your payment method and receipts. Please try again in a moment.");
  }

  async function act(kind: string, amount?: number, nextInterval?: typeof interval) {
    if (busy || (kind === "amount" && interval === "year" && !confirmed)) return;
    if (preview) {
      setConsentDate(null);
      views?.close();
      setStatus(de ? "Vorschau gespeichert. Es wurde keine Zahlung ausgelöst." : "Preview saved. No payment was made.");
      return;
    }
    setBusy(true);
    setError("");
    setStatus("");
    try {
      const response = await fetch("/api/membership/manage", {
        method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({
          kind, amount, interval: nextInterval,
          consent: kind === "amount" && amount !== undefined && interval === "year" && confirmed
            ? { version: ANNUAL_CHANGE_CONSENT_VERSION, amountCents: Math.round(amount * 100), renewalAt, locale } : undefined,
        }),
      });
      const result = await response.json() as { url?: string; code?: string };
      if (result.code === "renewalChanged") {
        setConsentDate(null);
        router.refresh();
        return setError(de ? "Das Verlängerungsdatum hat sich geändert. Prüfe deinen Beitrag und stimme erneut zu."
          : "Your renewal date changed. Review your contribution and confirm it again.");
      }
      if (!response.ok) return setError(result.code === "consent" ? copy.consentError
        : result.code === "amountError" ? copy.amountError
        : result.code === "billingDetailsRequired" ? (de
          ? "Ergänze unter Zahlungsmethode und Belege deinen Namen und deine Rechnungsadresse. Versuch es dann erneut."
          : "Add your name and billing address under Manage payment method, then try changing your contribution again.")
          : copy.unavailable);
      if (result.url) return window.location.assign(result.url);
      if (kind === "reactivate") trackLaunchEvent("membership_reactivated");
      if (kind === "amount" && nextInterval && nextInterval !== interval) trackLaunchEvent("membership_interval_change_scheduled");
      if (amount !== undefined) {
        setConsentDate(null);
        const value = contribution(Math.round(amount * 100), locale);
        setStatus(de ? `Dein neuer Beitrag von ${value} gilt ab dem ${renewal}.`
          : `Your new contribution of ${value} applies from ${renewal}.`);
        views?.close();
      }
      router.refresh();
    } catch {
      setError(copy.unavailable);
    } finally {
      setBusy(false);
    }
  }

  const notices = (portalNotice || status || error) && <div className="space-y-2 py-2">
      {portalNotice && (
        <Notification tone="error" action={hasPaymentHistory && <button type="button" className="v6-link action-text" onClick={() => views?.open("payments")}>{de ? "Zahlungsverlauf ansehen" : "View payment history"}</button>}>
          {portalNotice}
        </Notification>
      )}
      {status && <Notification tone="success">{status}</Notification>}
      {error && <RetroError>{error}</RetroError>}
    </div>;

  return (
    <div className="flex flex-col items-start">
      {canReactivate && <button className="btn btn-primary mb-2 min-h-11" disabled={busy} onClick={() => act("reactivate")}>{copy.reactivate}</button>}
      {canAdjust && (
        <MembershipView name="contribution" label={de ? "Beitrag ändern" : "Change your contribution"}>
            <MembershipPicker compact fixedInterval={interval} locale={locale} initial={cents / 100} action={copy.update} onContinue={busy || (interval === "year" && !confirmed) ? undefined : (amount, nextInterval) => act("amount", amount, nextInterval)}
              onContributionChange={() => { setConsentDate(null); setStatus(""); setError(""); }}
              beforeAction={(amount) => <div className="mt-4 space-y-3 text-sm"><p>
                {de ? "Aktueller Beitrag" : "Current contribution"} {contribution(paidCents, locale)} · {de ? "Neuer Beitrag" : "New contribution"} {contribution(Math.round(amount * 100), locale)}
                <br />{de ? "Gültig ab" : "Applies from"} {renewal}. {copy.today}
              </p>
              {interval === "year" && renewalAt && (
                <label className="flex items-start gap-2 leading-relaxed">
                  <input type="checkbox" className="mt-1 accent-petrol" checked={confirmed}
                    onChange={event => setConsentDate(event.target.checked ? renewalAt : null)} />
                  <span>{annualChangeConsent(Math.round(amount * 100), new Date(renewalAt), locale)}</span>
                </label>
              )}
              </div>} />
            {notices}
        </MembershipView>
      )}
      <button type="button" className={membershipLinkClass} disabled={busy} aria-expanded={preview ? previewOpen : undefined} onClick={openPaymentPortal}>
        {de ? "Zahlungsdaten verwalten" : "Manage payment method"}
      </button>
      {previewOpen && (
        <section className="mb-4 border border-petrol" aria-labelledby="sample-payment-title">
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
                <p className="font-medium">SimbaCasa {interval === "year" ? "Annual" : "Monthly"} Membership</p>
                <p>Sample payment · {contribution(paidCents, locale)}</p>
                <button type="button" className="v6-link action-text inline-flex min-h-11 items-center" onClick={downloadSampleReceipt}>
                  Download sample receipt
                </button>
              </div>
            </details>
          </div>
        </section>
      )}
      {views?.view !== "contribution" && notices}
    </div>
  );
}
