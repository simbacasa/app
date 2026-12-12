"use client";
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
    <section className="mt-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-2 bg-flexible-soft px-3 py-2.5">
      <div className="min-w-0">
        <h4 className="font-semibold text-petrol">{offer
          ? de ? "Noch verfügbar?" : "Still available?"
          : de ? "Suchst du noch?" : "Still looking?"}</h4>
        <p className="text-sm text-ink-muted">{offer
          ? de ? "Bitte bestätige, dass dein Zuhause noch frei ist." : "Please confirm that your home is still available."
          : de ? "Bitte bestätige, dass du noch ein Zuhause suchst." : "Please confirm that you're still looking for a home."}</p>
      </div>
      <button className="btn btn-primary" type="button" disabled={busy} onClick={confirm}>
        {offer ? de ? "Verfügbarkeit bestätigen" : "Confirm availability" : de ? "Suche bestätigen" : "Confirm search"}
      </button>
      {errorMessage && <p role="alert" className="basis-full text-sm">{errorMessage}</p>}
    </section>
  );
}
