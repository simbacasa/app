"use client";

import { useState } from "react";

export function AccountEmailForm({ address, pending, initialAddress, de = false }: { address?: string; pending?: string; initialAddress?: string; de?: boolean }) {
  const [email, setEmail] = useState(pending || address || initialAddress || "");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    try {
      const response = await fetch("/api/account-email", {
        method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email, de }),
      });
      const result = await response.json();
      setMessage(result.code === "verified" ? (de ? "Diese Adresse ist bereits bestätigt." : "This address is already verified.")
        : response.status === 409 && result.code === "unavailable"
          ? (de ? "Diese E-Mail-Adresse ist für dieses Konto nicht verfügbar. Verwende eine andere Adresse."
            : "This email address isn’t available for this account. Try a different address.")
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
    <label className="block">
      <span className="label">{de ? "E-Mail-Adresse" : "Email address"}</span>
      <input className="field" required autoComplete="email" type="email" maxLength={254} value={email} onChange={event => setEmail(event.target.value)} />
    </label>
    <p className="text-sm text-ink-muted">{de ? "Damit dein Konto unabhängig von Telegram erreichbar bleibt." : "To keep your account accessible, independently of Telegram."}</p>
    <button className="btn btn-primary" type="submit" disabled={busy}>{pending === email
      ? (de ? "Bestätigung erneut senden" : "Resend confirmation") : (de ? "Bestätigungslink senden" : "Send confirmation link")}</button>
    {message && <p className="text-sm" role="status">{message}</p>}
  </form>;
}
