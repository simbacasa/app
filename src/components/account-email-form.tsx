"use client";

import { accountEmailUnavailableMessage } from "@/lib/account-email-copy";
import { useRef, useState } from "react";
import { botCheckFailed, botCheckFailedDe } from "@/lib/bot-check-copy";
import { botCheckToken } from "@/lib/bot-check-browser";
import { useKeepChecking } from "./use-keep-checking";

export function AccountEmailForm({ address, pending, initialAddress, refused, de = false }: { address?: string; pending?: string; initialAddress?: string; refused?: "waiting" | "failed" | null; de?: boolean }) {
  const [email, setEmail] = useState(pending || address || initialAddress || "");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const checkBox = useRef<HTMLDivElement>(null);
  const [awaiting, setAwaiting] = useState(pending);
  const notSent = de ? "Wir konnten die E-Mail gerade nicht senden. Bitte versuche es später noch einmal."
    : "We couldn’t send the email just now. Please try again later.";
  const waiting = de ? "Wir konnten die E-Mail gerade nicht senden. Wir versuchen es weiter, du musst nichts tun."
    : "We couldn’t send the email just now. We’ll keep trying, so there’s nothing you need to do.";
  const confirmed = Boolean(awaiting) && address === awaiting && pending !== awaiting;
  useKeepChecking(Boolean(awaiting) && !confirmed);
  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    try {
      const botCheck = await botCheckToken(checkBox.current);
      const response = await fetch("/api/account-email", {
        method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email, de, botCheck }),
      });
      const result = await response.json();
      if ((response.ok && result.code !== "verified") || result.code === "not-sent" || result.code === "waiting") setAwaiting(email.trim().toLowerCase());
      setMessage(result.code === "verified" ? (de ? "Diese Adresse ist bereits bestätigt." : "This address is already verified.")
        : response.status === 409 && result.code === "unavailable"
          ? accountEmailUnavailableMessage(de)
        : result.code === "bot-check" ? (de ? botCheckFailedDe : botCheckFailed)
        : result.code === "waiting" ? waiting
        : result.code === "not-sent" ? notSent
        : !response.ok ? (result.code === "wait"
          ? (de ? "Bitte warte einen Moment." : "Please wait a minute before trying again.")
          : (de ? "Diese Adresse konnte nicht gespeichert werden. Prüfe sie bitte." : "We couldn’t save this address. Check it and try again."))
        : !result.deliveryReady ? (de ? "Die Adresse wurde gespeichert. Der E-Mail-Versand ist hier nicht verfügbar." : "Your address was saved. Email delivery is unavailable here.")
        : (de ? "Prüfe deinen Posteingang auf den Bestätigungslink." : "Check your inbox for the confirmation link."));
    } catch {
      setMessage(de ? "Bitte versuche es noch einmal." : "Please try again.");
    } finally { setBusy(false); }
  }
  return <form className="space-y-3" onSubmit={submit}>
    {address && pending && address !== pending && <p className="text-sm break-words">{de ? "Bestätigte Adresse" : "Verified address"} · {address}</p>}
    <label className="block text-left">
      <span className="label">{de ? "E-Mail-Adresse" : "Email address"}</span>
      <input className="field" required autoComplete="email" type="email" maxLength={254} value={email} onChange={event => setEmail(event.target.value)} />
    </label>
    <p className="text-left text-sm text-ink-muted">{de ? "Damit dein Konto unabhängig von Telegram erreichbar bleibt." : "To keep your account accessible, independently of Telegram."}</p>
    <div ref={checkBox} />
    <button className="btn btn-primary" type="submit" disabled={busy}>{pending === email
      ? (de ? "Bestätigung erneut senden" : "Resend confirmation") : (de ? "Bestätigungslink senden" : "Send confirmation link")}</button>
    {(confirmed || message || refused) && <p className="text-sm" role="status">{confirmed
      ? (de ? "Deine E-Mail-Adresse ist bestätigt." : "Your email address is verified.") : message || (refused === "waiting" ? waiting : notSent)}</p>}
  </form>;
}
