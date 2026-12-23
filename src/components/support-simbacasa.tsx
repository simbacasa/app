"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { BackChevron, BackLink, backLinkClass } from "@/components/v6/back-link";
import { MembershipThankYou } from "@/components/v6/completion-banner";
import { WindowTitleBar } from "@/components/v6/window-title-bar";
import styles from "./support-simbacasa.module.css";

const presets = [5, 10, 25] as const;
type Step = "amount" | "checkout" | "thanks";

export function SupportSimbaCasa({ profileHref, de = false, fromMembership = false }: { profileHref: string; de?: boolean; fromMembership?: boolean }) {
  const [step, setStep] = useState<Step>("amount");
  const [selection, setSelection] = useState<number | "other" | null>(null);
  const [custom, setCustom] = useState("");
  const heading = useRef<HTMLHeadingElement>(null);
  const customInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    heading.current?.focus();
  }, [step]);

  useEffect(() => {
    if (selection === "other") customInput.current?.focus();
  }, [selection]);

  const normalized = custom.trim().replace(",", ".");
  const entered = Number(normalized);
  const valid = /^\d+(?:\.\d{1,2})?$/.test(normalized)
    && entered > 0 && Number.isSafeInteger(Math.round(entered * 100));
  const amount = selection === "other" ? (valid ? entered : null) : selection;
  const formatted = amount === null ? "" : new Intl.NumberFormat(de ? "de-DE" : "en-IE", {
    style: "currency", currency: "EUR", minimumFractionDigits: Number.isInteger(amount) ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(amount);

  const profileLabel = fromMembership ? (de ? "Zurück zur Mitgliedschaft" : "Back to membership") : de ? "Zurück zum Profil" : "Back to profile";
  const continueLabel = de ? "Weiter zur Zahlung" : "Continue to payment";
  const title = step === "amount" ? (de ? "SimbaCasa unterstützen" : "Support SimbaCasa")
    : step === "checkout" ? (de ? "Bestätige deinen Beitrag" : "Confirm your contribution")
    : (de ? "Danke, dass du SimbaCasa unterstützt!" : "Thanks for supporting SimbaCasa!");

  return <div className={styles.page} lang={de ? "de" : "en"}>
    {step === "amount" && <BackLink href={profileHref}>{profileLabel}</BackLink>}
    {step === "checkout" && <button className={backLinkClass} type="button" onClick={() => setStep("amount")}>
      <BackChevron />{de ? "Zurück zum Betrag" : "Back to amount"}
    </button>}
    <section className={styles.window} aria-labelledby="support-simbacasa-title">
      <WindowTitleBar className={styles.titleBar}
        label={step === "checkout" ? (de ? "SimbaCasa · Testzahlung" : "SimbaCasa · Mock checkout") : "SimbaCasa"} />
      <div className={`${styles.body} ${step === "thanks" ? "text-center" : ""}`}>
        {step === "thanks" && <div className={styles.lion} aria-hidden="true"><MembershipThankYou play className={styles.lionArtwork} /></div>}
        <h1 className={styles.heading} id="support-simbacasa-title" ref={heading} tabIndex={-1}>{title}</h1>
        {step === "amount" && <>
          <p className={styles.intro}>{de
            ? "Wenn SimbaCasa dir geholfen hat, kannst du mit einem Beitrag unsere Gemeinschaft unterstützen. Der Beitrag ist einmalig und freiwillig. Deine Mitgliedschaft und dein Zugang bleiben unverändert."
            : "If SimbaCasa has been useful to you, you can chip in to help keep the community running. It’s a one-time, optional payment. Your membership and access stay the same."}</p>
          <form onSubmit={event => {
            event.preventDefault();
            if (amount !== null) setStep("checkout");
          }}>
            <fieldset>
              <legend className="mb-2 text-sm font-medium">{de ? "Wähle einen Betrag" : "Choose an amount"}</legend>
              <div className={styles.amounts}>
                {presets.map(value => <label key={value} className={styles.amountOption}>
                  <input className="sr-only" type="radio" name="support-amount" value={value}
                    checked={selection === value} onChange={() => setSelection(value)} />€{value}
                </label>)}
                <label className={styles.amountOption}>
                  <input className="sr-only" type="radio" name="support-amount" value="other"
                    checked={selection === "other"} onChange={() => setSelection("other")} />
                  {de ? "Anderer Betrag" : "Other amount"}
                </label>
              </div>
            </fieldset>
            {selection === "other" && <div className="mt-4">
              <label className="mb-2 block text-sm" htmlFor="support-custom-amount">{de ? "Dein Betrag in Euro" : "Your amount in euros"}</label>
              <div className={styles.moneyInput}>
                <span aria-hidden="true">€</span>
                <input id="support-custom-amount" ref={customInput} inputMode="decimal" autoComplete="off"
                  placeholder="0.00" value={custom} onChange={event => setCustom(event.target.value)}
                  aria-invalid={Boolean(custom.trim() && !valid)} aria-describedby="support-amount-feedback" />
              </div>
              <p id="support-amount-feedback" className="mt-1 text-sm text-delete" role="status">
                {custom.trim() && !valid && (de ? "Gib einen Betrag über null mit höchstens zwei Nachkommastellen ein."
                  : "Enter an amount above zero with up to two decimal places.")}
              </p>
            </div>}
            <button type="submit" className={`btn ${styles.primary}`} disabled={amount === null}>
              {continueLabel}{formatted && ` · ${formatted}`}
            </button>
          </form>
        </>}
        {step === "checkout" && <>
          <p className={styles.intro}>{de ? "Das ist eine Designvorschau. Es wird keine Zahlung ausgelöst." : "This is a design preview. No payment will be made."}</p>
          <div className={styles.summary}>
            <span>{de ? "Einmalige Zahlung" : "One-time payment"}</span><strong>{formatted}</strong>
          </div>
          <button type="button" className={`btn ${styles.primary}`} onClick={() => setStep("thanks")}>
            {de ? "Testzahlung bestätigen" : "Confirm mock payment"}
          </button>
          <Link className={styles.secondary} href={profileHref}>{profileLabel}</Link>
        </>}
        {step === "thanks" && <>
          <p className={styles.thanksAmount}>{formatted}</p>
          <p className="text-sm text-ink-muted">{de ? "Einmaliger Beitrag · Testbestätigung" : "One-time contribution · Mock confirmation"}</p>
          <Link className={`btn ${styles.primary}`} href={profileHref}>{profileLabel}</Link>
        </>}
      </div>
    </section>
  </div>;
}
