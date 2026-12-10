"use client";
import Link from "next/link";
import { WindowTitleBar } from "./v6/window-title-bar";
import { useState } from "react";
import { useRouter } from "next/navigation";

export function ReconfirmAvailability({ kind, id, language = "en" }: { kind: "offer" | "search"; id: number; language?: "en" | "de" }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const de = language === "de";
  const offer = kind === "offer";
  async function confirm() {
    setBusy(true);
    setErrorMessage("");
    try {
      const response = await fetch("/api/availability/confirm", {
        method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ id, kind }),
      });
      if (!response.ok) {
        const data = await response.json().catch(() => null);
        throw new Error(data?.error ?? "Couldn’t confirm right now.");
      }
      setConfirmed(true);
      router.refresh();
    } catch (error) { setErrorMessage(error instanceof Error ? error.message : "Couldn’t confirm right now."); }
    finally { setBusy(false); }
  }
  if (confirmed) return null;
  return (
    <section className="my-3 border border-line-strong">
      <WindowTitleBar label={<h3>{de ? "Kurz nachgefragt" : "A quick check-in"}</h3>} />
      <div className="space-y-2 p-3">
        <p className="font-semibold">{offer
          ? de ? "Ist dein Zuhause noch frei?" : "Is your home still available?"
          : de ? "Suchst du noch ein Zuhause?" : "Still looking for a home?"}</p>
        <p className="text-sm text-ink-muted">{offer
          ? de ? "Halte dein Angebot aktuell, damit andere wissen, dass sie dir schreiben können."
            : "Keep your listing up to date so other members know they can still contact you."
          : de ? "Halte dein Gesuch aktuell, damit andere wissen, dass du noch suchst."
            : "Keep your search up to date so other members know you're still looking."}</p>
        <div className="btn-row">
          <button className="btn btn-primary" type="button" disabled={busy} onClick={confirm}>
            {offer ? de ? "Noch verfügbar" : "Still available" : de ? "Ich suche noch" : "Still looking"}
          </button>
          <Link className="btn btn-secondary" href={offer ? `/listing/${id}/edit` : `/requests/${id}/edit`}>
            {de ? "Termine ändern" : "Update dates"}
          </Link>
        </div>
        {errorMessage && <p role="alert" className="text-sm">{errorMessage}</p>}
      </div>
    </section>
  );
}
